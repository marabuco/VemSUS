"""database/vemsus_schema_postgres.sql contra um PostgreSQL REAL, contra o script SQLite e contra o código.

Só roda com TEST_DATABASE_URL (banco DESCARTÁVEL: a fixture apaga o schema public) e com a pasta database/ presente.
"""
import asyncio
import logging
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import open_database
from app.main import create_app
from app.normalize import SERVICE_RULES, TYPE_RULES
from app.sync import run_sync
from app.synonyms import SERVICE_SYNONYMS

from .conftest import SAMPLE, TEST_PG, ckan_transport, nominatim_transport

DB_DIR = Path(__file__).resolve().parents[2] / "database"
PG_SQL = DB_DIR / "vemsus_schema_postgres.sql"
SQLITE_SQL = DB_DIR / "vemsus_schema_sqlite.sql"
pytestmark = pytest.mark.skipif(not (TEST_PG and PG_SQL.exists()), reason="precisa de TEST_DATABASE_URL e da pasta database/")

U = "INSERT INTO units VALUES ('x',NULL,'n','{t}','a',NULL,NULL,NULL,{lat},{lng},'{src}','{svc}'::jsonb,NULL,now())"


def connect():
    import psycopg

    return psycopg.connect(TEST_PG, autocommit=True)


def apply_script(conn) -> None:
    conn.execute(PG_SQL.read_text(encoding="utf-8"))


def test_script_idempotente_e_contagens(settings):
    with connect() as c:
        apply_script(c)
        q = lambda t: c.execute(f"SELECT count(*) FROM {t}").fetchone()[0]
        first = {t: q(t) for t in ("servico", "tipo_unidade", "sinonimo_busca", "fonte_dados", "emergencia_contato", "pagina_institucional")}
        apply_script(c)  # segunda vez: sem erro e sem duplicar (inclusive o contato SAMU, que não tem chave natural)
        assert {t: q(t) for t in first} == first
        assert first == {"servico": 18, "tipo_unidade": 10, "sinonimo_busca": 37, "fonte_dados": 1, "emergencia_contato": 1, "pagina_institucional": 3}
        assert c.execute("SELECT count(*) FROM tipo_unidade WHERE porta_entrada").fetchone()[0] == 7


def test_seed_identico_ao_do_sqlite(settings, tmp_path):
    """As duas versões do script precisam carregar exatamente os mesmos domínios."""
    lite = sqlite3.connect(tmp_path / "s.db")
    lite.executescript(SQLITE_SQL.read_text(encoding="utf-8"))
    with connect() as c:
        apply_script(c)
        for table, cols, bools in [
            ("tipo_unidade", "codigo, nome_completo, porta_entrada, cor_marcador, ordem", {2}),
            ("servico", "codigo, nome, emoji, categoria_rapida, filtro_infantil, ordem", {3, 4}),
            ("sinonimo_busca", "termo, servico_codigo", set()),
            ("fonte_dados", "codigo, descricao, url, licenca", set()),
            ("pagina_institucional", "slug, titulo, conteudo_md", set()),
        ]:
            from_lite = {tuple(bool(v) if i in bools else v for i, v in enumerate(r)) for r in lite.execute(f"SELECT {cols} FROM {table}")}
            from_pg = {tuple(r) for r in c.execute(f"SELECT {cols} FROM {table}").fetchall()}
            assert from_pg == from_lite, table


def test_dominios_e_sinonimos_iguais_ao_codigo(settings):
    with connect() as c:
        apply_script(c)
        assert {r[0] for r in c.execute("SELECT codigo FROM tipo_unidade")} == {t for t, _ in TYPE_RULES} | {"Centro de Saúde"}
        assert {r[0] for r in c.execute("SELECT nome FROM servico")} == {t for t, _ in SERVICE_RULES}
        nome = dict(c.execute("SELECT codigo, nome FROM servico").fetchall())
        seed: dict[str, set[str]] = {}
        for termo, cod in c.execute("SELECT termo, servico_codigo FROM sinonimo_busca"):
            seed.setdefault(termo, set()).add(nome[cod])
        assert seed == {k: set(v) for k, v in SERVICE_SYNONYMS.items()}


def test_sync_real_sobre_o_esquema_do_script_e_views_batem_com_a_api(settings):
    """Banco criado PELO SCRIPT (CHECKs + chave estrangeira ativos) + sincronização real, com unidades geocodificadas."""
    with connect() as c:
        apply_script(c)
    db = open_database(settings)
    logging.disable(logging.INFO)
    result = asyncio.run(run_sync(settings, db, ckan_transport=ckan_transport(SAMPLE), geo_transport=nominatim_transport()))
    assert result["ok"], result

    with TestClient(create_app(settings)) as client:
        meta = client.get("/api/meta").json()
        units = client.get("/api/units?limit=1000").json()
        diag = client.get("/api/admin/diagnostico", headers={"X-Admin-Token": settings.admin_token}).json() if settings.admin_token else {}
    with connect() as c:
        assert c.execute("SELECT count(*) FROM v_unidade_servico WHERE servico_codigo IS NULL").fetchone()[0] == 0
        assert tuple(c.execute("SELECT unidades_exibidas, unidades_sem_localizacao, localizacao_aproximada FROM v_meta").fetchone()) == \
            (meta["unitsServed"], meta["unitsWithoutLocation"], meta["approximateLocation"])
        assert c.execute("SELECT count(*) FROM v_unidade").fetchone()[0] == units["total"]
        assert {r[0] for r in c.execute("SELECT DISTINCT status FROM v_unidade")} == {u["status"] for u in units["units"]} == {"unknown"}
        assert c.execute("SELECT sum(unidades) FROM v_qualidade").fetchone()[0] == c.execute("SELECT count(*) FROM units").fetchone()[0]
        assert c.execute("SELECT count(*) FROM units WHERE geo_source='geocoded'").fetchone()[0] >= 1
    assert diag.get("banco", "postgresql") == "postgresql"


@pytest.mark.parametrize("sql", [
    U.format(t="USF", lat=-9.5, lng=-34.9, src="official", svc="[]"),            # fora do Recife
    U.format(t="USF", lat=-8.0, lng=-34.9, src="missing", svc="[]"),             # 'missing' com coordenada
    U.format(t="USF", lat="NULL", lng="NULL", src="official", svc="[]"),         # sem coordenada mas não 'missing'
    U.format(t="USF", lat=-8.0, lng=-34.9, src="chutada", svc="[]"),             # origem inválida
    U.format(t="USF", lat=-8.0, lng=-34.9, src="official", svc='{"a":1}'),       # JSON, mas não lista
    U.format(t="Tipo Inventado", lat=-8.0, lng=-34.9, src="official", svc="[]"),  # chave estrangeira (no Postgres é SEMPRE aplicada)
])
def test_garantias_do_banco_rejeitam_dados_invalidos(settings, sql):
    import psycopg

    with connect() as c:
        apply_script(c)
        with pytest.raises((psycopg.errors.CheckViolation, psycopg.errors.ForeignKeyViolation)):
            c.execute(sql)
        c.execute(U.format(t="USF", lat=-8.0, lng=-34.9, src="official", svc='["Vacinação"]').replace("'x'", "'ok'"))


def test_ordem_inversa_backend_cria_as_tabelas_e_depois_roda_o_script(settings):
    """Documentado: CREATE TABLE IF NOT EXISTS não altera a tabela units já criada pelo backend (sem CHECK); o resto é criado."""
    db = open_database(settings)
    db.replace_units([{"id": "cnes-1", "cnes": "1", "name": "U", "type": "USF", "address": "a", "neighborhood": "b", "phone": None,
                       "schedule": None, "lat": -8.05, "lng": -34.9, "geo_source": "official", "services": ["Vacinação"], "before_visit": None}])
    with connect() as c:
        apply_script(c)
        assert c.execute("SELECT count(*) FROM servico").fetchone()[0] == 18
        assert c.execute("SELECT count(*) FROM v_unidade_servico WHERE servico_codigo IS NOT NULL").fetchone()[0] == 1
