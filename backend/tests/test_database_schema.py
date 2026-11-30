"""Mantém database/vemsus_schema_sqlite.sql e backend/app/db.py em sincronia.

Roda no repositório completo (o CI faz checkout de tudo). Se a pasta database/ não existir, o teste é ignorado.
Se este teste falhar depois de uma mudança, atualize os DOIS lados: o script SQL e o código (e o MODELO_DADOS.md).
"""
import asyncio
import logging
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import Database
from app.main import create_app
from app.normalize import SERVICE_RULES, TYPE_RULES
from app.sync import run_sync
from app.synonyms import SERVICE_SYNONYMS

from .conftest import SAMPLE, ckan_transport, nominatim_transport

SQL_PATH = Path(__file__).resolve().parents[2] / "database" / "vemsus_schema_sqlite.sql"
pytestmark = pytest.mark.skipif(not SQL_PATH.exists(), reason="pasta database/ ausente (só roda no repositório completo)")

BACKEND_TABLES = ("units", "geocode_cache", "sync_log")


def apply_script(path) -> sqlite3.Connection:
    conn = sqlite3.connect(path)
    conn.executescript(SQL_PATH.read_text(encoding="utf-8"))
    return conn


def columns(conn: sqlite3.Connection, table: str) -> list[tuple[str, str]]:
    return [(r[1], r[2].upper()) for r in conn.execute(f"PRAGMA table_info({table})")]


def test_colunas_identicas_ao_db_py_na_mesma_ordem(tmp_path):
    """O backend grava com INSERT posicional: qualquer diferença de coluna ou de ordem quebra a sincronização."""
    Database(str(tmp_path / "backend.db"))
    from_backend = sqlite3.connect(tmp_path / "backend.db")
    from_script = apply_script(tmp_path / "script.db")
    for table in BACKEND_TABLES:
        assert columns(from_script, table) == columns(from_backend, table), table


def test_script_e_idempotente_e_o_seed_bate_com_o_readme(tmp_path):
    conn = apply_script(tmp_path / "a.db")
    counts = lambda: {t: conn.execute(f"SELECT count(*) FROM {t}").fetchone()[0]
                      for t in ("servico", "tipo_unidade", "sinonimo_busca", "fonte_dados", "pagina_institucional")}
    first = counts()
    conn.executescript(SQL_PATH.read_text(encoding="utf-8"))  # segunda execução: sem erro e sem duplicar
    assert counts() == first
    assert first["servico"] == 18 and first["tipo_unidade"] == 10  # o que o README afirma


def test_dominios_e_sinonimos_iguais_ao_codigo(tmp_path):
    conn = apply_script(tmp_path / "a.db")
    assert {r[0] for r in conn.execute("SELECT codigo FROM tipo_unidade")} == {t for t, _ in TYPE_RULES} | {"Centro de Saúde"}
    assert {r[0] for r in conn.execute("SELECT nome FROM servico")} == {t for t, _ in SERVICE_RULES}
    nome = dict(conn.execute("SELECT codigo, nome FROM servico"))
    seed: dict[str, set[str]] = {}
    for termo, codigo in conn.execute("SELECT termo, servico_codigo FROM sinonimo_busca"):
        seed.setdefault(termo, set()).add(nome[codigo])
    assert seed == {k: set(v) for k, v in SERVICE_SYNONYMS.items()}


def test_sync_real_passa_nas_restricoes_do_script_e_as_views_batem_com_a_api(settings):
    """Banco criado PELO SCRIPT (com todos os CHECK) + sincronização real, inclusive unidades geocodificadas."""
    settings = settings.model_copy(update={"database_url": ""})  # este teste é do SQLite, mesmo se a suíte rodar com Postgres
    apply_script(settings.database_path).close()
    db = Database(settings.database_path)
    logging.disable(logging.INFO)
    result = asyncio.run(run_sync(settings, db, ckan_transport=ckan_transport(SAMPLE), geo_transport=nominatim_transport()))
    assert result["ok"], result  # um CHECK violado derrubaria a sincronização inteira

    conn = sqlite3.connect(settings.database_path)
    conn.execute("PRAGMA foreign_keys = ON")
    assert conn.execute("PRAGMA foreign_key_check").fetchall() == []  # todo tipo existe em tipo_unidade
    assert conn.execute("SELECT count(*) FROM v_unidade_servico WHERE servico_codigo IS NULL").fetchone()[0] == 0  # serviço fora do cadastro

    with TestClient(create_app(settings)) as client:
        meta = client.get("/api/meta").json()
        units = client.get("/api/units?limit=1000").json()
    view = conn.execute("SELECT unidades_exibidas, unidades_sem_localizacao, localizacao_aproximada FROM v_meta").fetchone()
    assert view == (meta["unitsServed"], meta["unitsWithoutLocation"], meta["approximateLocation"])
    assert conn.execute("SELECT count(*) FROM v_unidade").fetchone()[0] == units["total"]
    assert {r[0] for r in conn.execute("SELECT DISTINCT status FROM v_unidade")} == {u["status"] for u in units["units"]} == {"unknown"}


@pytest.mark.parametrize("sql", [
    "INSERT INTO units VALUES ('x',NULL,'n','USF','a',NULL,NULL,NULL,-9.5,-34.9,'official','[]',NULL,'t')",       # fora do Recife
    "INSERT INTO units VALUES ('x',NULL,'n','USF','a',NULL,NULL,NULL,-8.0,-34.9,'missing','[]',NULL,'t')",       # 'missing' com coordenada
    "INSERT INTO units VALUES ('x',NULL,'n','USF','a',NULL,NULL,NULL,NULL,NULL,'official','[]',NULL,'t')",       # coordenada sumiu mas não é 'missing'
    "INSERT INTO units VALUES ('x',NULL,'n','USF','a',NULL,NULL,NULL,-8.0,-34.9,'chutada','[]',NULL,'t')",       # origem inválida
    "INSERT INTO units VALUES ('x',NULL,'n','USF','a',NULL,NULL,NULL,-8.0,-34.9,'official','nao-e-json',NULL,'t')",  # services inválido
    "INSERT INTO units VALUES ('x',NULL,'n','USF','a',NULL,NULL,NULL,-8.0,-34.9,'official','{\"a\":1}',NULL,'t')",   # JSON, mas não lista
])
def test_garantias_do_banco_rejeitam_dados_invalidos(tmp_path, sql):
    conn = apply_script(tmp_path / "a.db")
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(sql)
    conn.execute("INSERT INTO units VALUES ('ok',NULL,'n','USF','a',NULL,NULL,NULL,-8.0,-34.9,'official','[\"Vacinação\"]',NULL,'t')")
