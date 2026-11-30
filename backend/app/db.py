"""Banco do VemSUS: SQLite (padrão, arquivo único) ou PostgreSQL (DATABASE_URL), com a MESMA interface.

O catálogo é um *snapshot* da base oficial; nada de dado pessoal é gravado. Use `open_database(settings)`.
"""
import json
import sqlite3
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY, cnes TEXT, name TEXT NOT NULL, type TEXT NOT NULL,
  address TEXT NOT NULL, neighborhood TEXT, phone TEXT, schedule TEXT,
  lat REAL, lng REAL, geo_source TEXT NOT NULL, services TEXT NOT NULL,
  before_visit TEXT, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_units_type ON units(type);
CREATE TABLE IF NOT EXISTS geocode_cache (
  key TEXT PRIMARY KEY, lat REAL, lng REAL, fetched_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS sync_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, started_at TEXT NOT NULL, finished_at TEXT,
  ok INTEGER, units_saved INTEGER, without_geo INTEGER, error TEXT, diagnostics TEXT
);
"""


class Database:
    kind = "sqlite"

    def __init__(self, path: str):
        if path != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(path, check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        self.lock = threading.Lock()
        with self.lock:
            self.conn.executescript(SCHEMA)

    def close(self) -> None:
        with self.lock:
            self.conn.close()

    # ---- unidades
    def replace_units(self, units: list[dict]) -> None:
        """Troca o snapshot de forma atômica. Chamado só quando há unidades (nunca apaga o último bom)."""
        now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        rows = [
            (
                u["id"], u["cnes"], u["name"], u["type"], u["address"], u["neighborhood"], u["phone"],
                u["schedule"], u["lat"], u["lng"], u["geo_source"], json.dumps(u["services"], ensure_ascii=False),
                u["before_visit"], now,
            )
            for u in units
        ]
        with self.lock, self.conn:
            self.conn.execute("DELETE FROM units")
            self.conn.executemany("INSERT INTO units VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)", rows)

    def all_units(self) -> list[dict]:
        with self.lock:
            rows = self.conn.execute("SELECT * FROM units").fetchall()
        out = []
        for r in rows:
            d = dict(r)
            d["services"] = json.loads(d["services"])
            out.append(d)
        return out

    # ---- cache de geocodificação ((lat,lng) | () = falha conhecida | None = sem entrada)
    def geocode_cache_get(self, key: str, retry_days: int):
        with self.lock:
            r = self.conn.execute("SELECT lat,lng,fetched_at FROM geocode_cache WHERE key=?", (key,)).fetchone()
        if not r:
            return None
        if r["lat"] is None:
            return () if time.time() - r["fetched_at"] < retry_days * 86400 else None
        return (r["lat"], r["lng"])

    def geocode_cache_put(self, key: str, coords) -> None:
        lat, lng = coords if coords else (None, None)
        with self.lock, self.conn:
            self.conn.execute(
                "INSERT OR REPLACE INTO geocode_cache VALUES (?,?,?,?)", (key, lat, lng, time.time())
            )

    # ---- log de sincronização
    def log_start(self) -> int:
        with self.lock, self.conn:
            cur = self.conn.execute(
                "INSERT INTO sync_log(started_at) VALUES (?)", (time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),)
            )
            return int(cur.lastrowid)

    def log_finish(self, log_id: int, ok: bool, saved: int, without_geo: int, error: str | None, diag: dict | None):
        with self.lock, self.conn:
            self.conn.execute(
                "UPDATE sync_log SET finished_at=?, ok=?, units_saved=?, without_geo=?, error=?, diagnostics=? WHERE id=?",
                (
                    time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), int(ok), saved, without_geo, error,
                    json.dumps(diag, ensure_ascii=False) if diag else None, log_id,
                ),
            )

    def last_sync(self, only_ok: bool = False) -> dict | None:
        q = "SELECT * FROM sync_log " + ("WHERE ok=1 " if only_ok else "") + "ORDER BY id DESC LIMIT 1"
        with self.lock:
            r = self.conn.execute(q).fetchone()
        if not r:
            return None
        d = dict(r)
        d["diagnostics"] = json.loads(d["diagnostics"]) if d["diagnostics"] else None
        return d


# =====================================================================================================
# PostgreSQL (opcional). Mesmos métodos e mesmos formatos de retorno do SQLite, para o resto do código
# não saber qual banco está por baixo. Usa psycopg 3, importado só quando necessário.
# =====================================================================================================
PG_SCHEMA = """
CREATE TABLE IF NOT EXISTS units (
  id text PRIMARY KEY, cnes text, name text NOT NULL, type text NOT NULL,
  address text NOT NULL, neighborhood text, phone text, schedule text,
  lat double precision, lng double precision, geo_source text NOT NULL, services jsonb NOT NULL,
  before_visit text, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_units_type ON units(type);
CREATE TABLE IF NOT EXISTS geocode_cache (
  key text PRIMARY KEY, lat double precision, lng double precision, fetched_at double precision NOT NULL
);
CREATE TABLE IF NOT EXISTS sync_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz, ok boolean, units_saved integer, without_geo integer, error text, diagnostics jsonb
);
"""

_UNIT_COLUMNS = ("id, cnes, name, type, address, neighborhood, phone, schedule, lat, lng, geo_source, "
                 "services, before_visit")


def _iso(value: datetime | None) -> str | None:
    return value.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if value else None


class PostgresDatabase:
    kind = "postgresql"

    def __init__(self, url: str):
        import psycopg  # noqa: F401  (falha cedo e com mensagem clara se faltar a dependência)

        self.url = url
        self.lock = threading.RLock()
        self.conn = None
        self._connect()
        # Várias réplicas podem subir juntas: o lock evita corrida no CREATE TABLE IF NOT EXISTS.
        with self.lock, self.conn.transaction():
            self.conn.execute("SELECT pg_advisory_xact_lock(727001)")
            self.conn.execute(PG_SCHEMA)

    def _connect(self) -> None:
        import psycopg
        from psycopg.rows import dict_row

        # prepare_threshold=None: sem comandos preparados no servidor, para funcionar atrás de pooler em modo transação
        # (PgBouncer, usado por vários provedores gerenciados). O volume de consultas aqui é minúsculo.
        self.conn = psycopg.connect(self.url, autocommit=True, row_factory=dict_row, connect_timeout=10, prepare_threshold=None)

    def _run(self, fn):
        """Executa fn(conn); se a conexão caiu (ociosidade, reinício do servidor), reconecta e tenta de novo uma vez."""
        import psycopg

        with self.lock:
            for attempt in (0, 1):
                try:
                    return fn(self.conn)
                except (psycopg.OperationalError, psycopg.InterfaceError):
                    if attempt:
                        raise
                    try:
                        self.conn.close()
                    except Exception:  # noqa: BLE001
                        pass
                    self._connect()

    def close(self) -> None:
        with self.lock:
            self.conn.close()

    # ---- unidades
    def replace_units(self, units: list[dict]) -> None:
        """Troca o snapshot numa única transação: se algo falhar, o último snapshot bom continua intacto."""
        from psycopg.types.json import Jsonb

        rows = [
            (u["id"], u["cnes"], u["name"], u["type"], u["address"], u["neighborhood"], u["phone"], u["schedule"],
             u["lat"], u["lng"], u["geo_source"], Jsonb(u["services"]), u["before_visit"])
            for u in units
        ]

        def work(conn):
            with conn.transaction():
                conn.execute("DELETE FROM units")
                with conn.cursor() as cur:
                    cur.executemany(f"INSERT INTO units ({_UNIT_COLUMNS}) VALUES ({','.join(['%s'] * 13)})", rows)

        self._run(work)

    def all_units(self) -> list[dict]:
        rows = self._run(lambda c: c.execute(f"SELECT {_UNIT_COLUMNS}, updated_at FROM units ORDER BY name, id").fetchall())
        for r in rows:
            r["updated_at"] = _iso(r["updated_at"])
        return rows

    # ---- cache de geocodificação ((lat,lng) | () = falha conhecida | None = sem entrada)
    def geocode_cache_get(self, key: str, retry_days: int):
        r = self._run(lambda c: c.execute("SELECT lat, lng, fetched_at FROM geocode_cache WHERE key=%s", (key,)).fetchone())
        if not r:
            return None
        if r["lat"] is None:
            return () if time.time() - r["fetched_at"] < retry_days * 86400 else None
        return (r["lat"], r["lng"])

    def geocode_cache_put(self, key: str, coords) -> None:
        lat, lng = coords if coords else (None, None)
        self._run(lambda c: c.execute(
            "INSERT INTO geocode_cache (key, lat, lng, fetched_at) VALUES (%s,%s,%s,%s) "
            "ON CONFLICT (key) DO UPDATE SET lat=EXCLUDED.lat, lng=EXCLUDED.lng, fetched_at=EXCLUDED.fetched_at",
            (key, lat, lng, time.time())))

    # ---- log de sincronização
    def log_start(self) -> int:
        return int(self._run(lambda c: c.execute("INSERT INTO sync_log (started_at) VALUES (now()) RETURNING id").fetchone())["id"])

    def log_finish(self, log_id: int, ok: bool, saved: int, without_geo: int, error: str | None, diag: dict | None):
        from psycopg.types.json import Jsonb

        self._run(lambda c: c.execute(
            "UPDATE sync_log SET finished_at=now(), ok=%s, units_saved=%s, without_geo=%s, error=%s, diagnostics=%s WHERE id=%s",
            (bool(ok), saved, without_geo, error, Jsonb(diag) if diag else None, log_id)))

    def last_sync(self, only_ok: bool = False) -> dict | None:
        q = "SELECT * FROM sync_log " + ("WHERE ok " if only_ok else "") + "ORDER BY id DESC LIMIT 1"
        r = self._run(lambda c: c.execute(q).fetchone())
        if not r:
            return None
        r["started_at"], r["finished_at"] = _iso(r["started_at"]), _iso(r["finished_at"])
        r["ok"] = None if r["ok"] is None else int(r["ok"])  # mesmo formato do SQLite (0/1)
        return r


def open_database(settings) -> "Database | PostgresDatabase":
    """PostgreSQL se DATABASE_URL estiver preenchida; senão SQLite em DATABASE_PATH."""
    url = (settings.database_url or "").strip()
    if url:
        if not url.startswith(("postgresql://", "postgres://")):
            raise ValueError("DATABASE_URL deve começar com postgresql:// (ou postgres://).")
        return PostgresDatabase(url)
    return Database(settings.database_path)
