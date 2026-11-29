"""Datasets complementares (USF / Unidades Especializadas): não têm tipo_unidade e podem falhar sem derrubar o sync."""
import asyncio
import json

import httpx

from app.db import Database
from app.sync import run_sync

from .conftest import SAMPLE, row

MAIN = "c960077b-640c-4cbc-9fac-01be82bf54d9"
USF = "7ec4de7c-004c-4be1-88b1-80b70cf1250a"
ESPEC = "a865a988-4b4f-47e8-8e9e-6eaa9ffe9bbf"


def multi_transport(data: dict[str, list[dict] | int]):
    """Serve registros por resource_id; um int vira esse status HTTP (ex.: 500)."""
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        rows = data[body["resource_id"]]
        if isinstance(rows, int):
            return httpx.Response(rows, json={"success": False})
        off, lim = body["offset"], body["limit"]
        return httpx.Response(200, json={"success": True, "result": {"records": rows[off:off + lim], "total": len(rows)}})
    return httpx.MockTransport(handler)


def usf_row(**kw):
    r = row(nome_oficial="USF Nova", cnes=2499999, endereco="Rua Z, 1", bairro="Água Fria",
            tipo_servico="Vacinação", latitude=-8.0100, longitude=-34.8900, **kw)
    r.pop("tipo_unidade")  # o dataset de USF não tem essa coluna
    return r


def test_extra_aplica_tipo_une_por_cnes_e_conta_novas(settings):
    settings.ckan_extra_resources = f"{USF}:Unidade de Saúde da Família"
    dup = usf_row()
    dup.update(nome_oficial="USF Alto do Céu", cnes=2400001, tipo_servico="Saúde da criança")  # mesma unidade do principal
    t = multi_transport({MAIN: SAMPLE, USF: [usf_row(), dup]})
    db = Database(settings.database_path)
    res = asyncio.run(run_sync(settings, db, ckan_transport=t))
    assert res["ok"]
    by_cnes = {u["cnes"]: u for u in db.all_units()}
    assert by_cnes["2499999"]["type"] == "USF"  # tipo padrão do recurso foi aplicado
    assert "Saúde da Criança" in by_cnes["2400001"]["services"]  # serviço do complementar foi unido
    assert by_cnes["2400001"]["name"] == "USF Alto do Céu"  # cadastro principal prevalece
    diag = db.last_sync()["diagnostics"]
    assert diag["units_only_in_extra"] == 1 and diag["units_by_type"]["USF"] >= 2


def test_extra_fora_do_ar_nao_derruba_o_sync(settings):
    settings.ckan_extra_resources = f"{USF}:USF,{ESPEC}:Centro Especializado"
    t = multi_transport({MAIN: SAMPLE, USF: 500, ESPEC: [row(nome_oficial="CEM X", cnes=2488888, endereco="Rua Y",
                                                             bairro="B", latitude=-8.05, longitude=-34.9)]})
    db = Database(settings.database_path)
    settings.ckan_timeout_s = 2
    res = asyncio.run(run_sync(settings, db, ckan_transport=t))
    assert res["ok"]
    diag = db.last_sync()["diagnostics"]
    assert diag["extra_resources_failed"] == [USF]
    assert any(u["cnes"] == "2488888" for u in db.all_units())


def test_sem_extras_comportamento_igual_ao_anterior(settings):
    assert settings.extra_resources == []
    settings.ckan_extra_resources = " , x:Tipo A ,y"
    assert settings.extra_resources == [("x", "Tipo A"), ("y", "")]


def test_resource_id_mudou_o_app_acha_o_atual(settings):
    novo = "11111111-2222-3333-4444-555555555555"

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        if request.url.path.endswith("package_show"):
            return httpx.Response(200, json={"success": True, "result": {"resources": [
                {"id": "meta-json", "format": "JSON", "datastore_active": False},
                {"id": novo, "format": "CSV", "datastore_active": True, "last_modified": "2026-11-01"},
            ]}})
        if body["resource_id"] != novo:
            return httpx.Response(404, json={"success": False})  # id antigo: não existe mais
        return httpx.Response(200, json={"success": True, "result": {"records": SAMPLE, "total": len(SAMPLE)}})

    db = Database(settings.database_path)
    res = asyncio.run(run_sync(settings, db, ckan_transport=httpx.MockTransport(handler)))
    assert res["ok"]
    assert db.last_sync()["diagnostics"]["resource_id_used"] == novo


def test_resource_id_mudou_e_dataset_sem_alternativa_mantem_snapshot(settings):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("package_show"):
            return httpx.Response(200, json={"success": True, "result": {"resources": []}})
        return httpx.Response(404, json={"success": False})

    db = Database(settings.database_path)
    res = asyncio.run(run_sync(settings, db, ckan_transport=httpx.MockTransport(handler)))
    assert not res["ok"]


# ---- fallback pelo ARQUIVO CSV (busca package_show -> url do recurso), quando o datastore não responde
import csv
import io

from app.ckan import decode_csv_bytes, parse_csv

CSV_URL = "https://dados.recife.pe.gov.br/dataset/x/resource/y/download/rede.csv"


def sample_csv_bytes(delimiter=";", encoding="cp1252") -> bytes:
    cols = ["tipo_unidade", "nome_oficial", "rpa", "distrito_sanitario", "microregiao", "cnes", "cod_nat", "tipo_servico",
            "endereço", "bairro", "fone", "especialidade", "como_usar", "horario", "ordem", "latitude", "longitude"]
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=delimiter)
    w.writerow(cols)
    for r in SAMPLE:
        w.writerow(["" if r.get(c) is None else r.get(c, "") for c in cols])
    return buf.getvalue().encode(encoding)


def csv_handler(url=CSV_URL, payload=None, datastore_status=404):
    payload = payload or sample_csv_bytes()

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("package_show"):
            return httpx.Response(200, json={"success": True, "result": {"resources": [
                {"id": "c960077b-640c-4cbc-9fac-01be82bf54d9", "format": "CSV", "datastore_active": False, "url": url}]}})
        if request.method == "POST":  # datastore_search
            return httpx.Response(datastore_status, json={"success": False})
        return httpx.Response(200, content=payload)

    return httpx.MockTransport(handler)


def test_datastore_fora_usa_o_arquivo_csv_em_latin1_com_ponto_e_virgula(settings):
    db = Database(settings.database_path)
    res = asyncio.run(run_sync(settings, db, ckan_transport=csv_handler()))
    assert res["ok"]
    diag = db.last_sync()["diagnostics"]
    assert diag["fetched"]["via"] == "csv"
    names = {u["name"] for u in db.all_units()}
    assert "USF Alto do Céu" in names and "Policlínica Salomão Kelner" in names  # acentos sobreviveram ao cp1252
    upa = next(u for u in db.all_units() if u["name"] == "UPA Imbiribeira")
    assert upa["lat"] < 0 and upa["geo_source"] == "official"  # coordenada "8,1190" (texto) foi corrigida


def test_csv_de_host_estranho_e_recusado(settings):
    db = Database(settings.database_path)
    res = asyncio.run(run_sync(settings, db, ckan_transport=csv_handler(url="https://evil.example.com/a.csv")))
    assert not res["ok"]


def test_decodificacao_e_delimitador():
    assert decode_csv_bytes("endereço;x\n".encode("utf-8-sig")).startswith("endereço")
    assert decode_csv_bytes("endereço;x\n".encode("cp1252")).startswith("endereço")
    assert parse_csv("a;b\n1;2\n") == [{"a": "1", "b": "2"}]
    assert parse_csv('a,b\n"x, y",2\n') == [{"a": "x, y", "b": "2"}]
