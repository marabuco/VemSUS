"""Contrato da camada de banco: o MESMO teste vale para SQLite (padrão) e PostgreSQL (TEST_DATABASE_URL).

Se você mexer em backend/app/db.py, estes testes dizem se os dois bancos continuam se comportando igual.
"""
import re
import sqlite3

import pytest

from app.db import open_database

from .conftest import TEST_PG

ISO = re.compile(r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$")


def unit(i: str, **kw) -> dict:
    base = dict(id=i, cnes=i.removeprefix("cnes-"), name=f"Unidade {i}", type="USF", address="Rua Á, 1", neighborhood="Várzea",
                phone=None, schedule="Seg a Sex · 7h às 17h", lat=-8.05, lng=-34.9, geo_source="official",
                services=["Vacinação", "Saúde da Criança"], before_visit="Leve o cartão do SUS.")
    return {**base, **kw}


def test_kind_corresponde_a_configuracao(settings):
    assert open_database(settings).kind == ("postgresql" if TEST_PG else "sqlite")


def test_url_invalida_e_recusada(settings):
    with pytest.raises(ValueError):
        open_database(settings.model_copy(update={"database_url": "mysql://x"}))


def test_unidades_ida_e_volta_preservam_tipos_acentos_e_nulos(settings):
    db = open_database(settings)
    sent = [unit("cnes-2400001"), unit("h-abc", cnes=None, lat=None, lng=None, geo_source="missing", services=[], before_visit=None)]
    db.replace_units(sent)
    got = {u["id"]: u for u in db.all_units()}
    assert set(got) == {"cnes-2400001", "h-abc"}
    for u in sent:
        for k, v in u.items():
            assert got[u["id"]][k] == v, (u["id"], k)  # services volta como lista, lat/lng como float, None como None
    assert ISO.match(got["h-abc"]["updated_at"])


def test_troca_de_snapshot_e_atomica_o_ultimo_bom_sobrevive_a_falha(settings):
    db = open_database(settings)
    db.replace_units([unit("cnes-1"), unit("cnes-2")])
    bad = [unit("cnes-9"), unit("cnes-8", name=None)]  # name é NOT NULL: falha DEPOIS do DELETE
    with pytest.raises((sqlite3.IntegrityError, Exception)):
        db.replace_units(bad)
    assert {u["id"] for u in db.all_units()} == {"cnes-1", "cnes-2"}


def test_troca_substitui_tudo_sem_duplicar(settings):
    db = open_database(settings)
    db.replace_units([unit("cnes-1"), unit("cnes-2")])
    db.replace_units([unit("cnes-2", name="Renomeada"), unit("cnes-3")])
    assert {u["id"]: u["name"] for u in db.all_units()} == {"cnes-2": "Renomeada", "cnes-3": "Unidade cnes-3"}


def test_cache_de_geocodificacao(settings):
    db = open_database(settings)
    assert db.geocode_cache_get("rua a", 7) is None
    db.geocode_cache_put("rua a", (-8.05, -34.9))
    assert db.geocode_cache_get("rua a", 7) == (-8.05, -34.9)
    db.geocode_cache_put("rua a", (-8.06, -34.91))  # atualiza, não duplica
    assert db.geocode_cache_get("rua a", 7) == (-8.06, -34.91)
    db.geocode_cache_put("rua b", None)  # falha conhecida
    assert db.geocode_cache_get("rua b", 7) == ()
    assert db.geocode_cache_get("rua b", 0) is None  # janela de nova tentativa vencida


def test_log_de_sincronizacao(settings):
    db = open_database(settings)
    assert db.last_sync() is None and db.last_sync(only_ok=True) is None
    first = db.log_start()
    db.log_finish(first, False, 0, 0, "portal fora do ar", None)
    assert db.last_sync(only_ok=True) is None  # falha não conta como "última boa"
    failed = db.last_sync()
    assert failed["ok"] == 0 and failed["error"] == "portal fora do ar" and failed["diagnostics"] is None

    second = db.log_start()
    assert second > first
    diag = {"fetched": {"via": "csv", "resource_id": "x"}, "units_by_type": {"Policlínica": 2}, "unmapped_type_values": {}}
    db.log_finish(second, True, 12, 3, None, diag)
    last = db.last_sync(only_ok=True)
    assert last["id"] == second and last["ok"] == 1 and last["units_saved"] == 12 and last["without_geo"] == 3
    assert last["diagnostics"] == diag
    assert ISO.match(last["started_at"]) and ISO.match(last["finished_at"])


@pytest.mark.skipif(not TEST_PG, reason="só PostgreSQL")
def test_postgres_reconecta_sozinho_se_a_conexao_cair(settings):
    db = open_database(settings)
    db.replace_units([unit("cnes-1")])
    db.conn.close()  # simula servidor reiniciado / conexão ociosa derrubada
    assert [u["id"] for u in db.all_units()] == ["cnes-1"]
    db.log_start()  # e as escritas também funcionam depois de reconectar
