"""Mostra, no console, se as LINHAS REAIS do portal de dados do Recife chegam e como o VemSUS as interpreta.

Uso (dentro de backend/, com `pip install -r requirements.txt`):
    python scripts/explorar_portal.py                    # confere os 3 datasets conhecidos e simula o sync
    python scripts/explorar_portal.py --descobrir        # lista outros datasets do grupo "saude" (não baixa)
    python scripts/explorar_portal.py --salvar saida/    # grava CSVs (UTF-8) + resumo.json

Baseado na rotina package_search + download de recursos, com estas diferenças:
  * parte dos datasets CONHECIDOS (slug), que é determinístico; a descoberta por palavra-chave é opcional;
  * palavras-chave por palavra inteira ("upa" não casa com "ocupacional");
  * CSV lido com UTF-8 ou Windows-1252 e separador , ou ; (read_csv padrão falha em CSV de planilha brasileira);
  * sem pandas/pyarrow (parquet quebra com colunas de tipos mistos, como cnes e fone);
  * escolhe o recurso CSV certo (datastore ativo, mais recente) em vez do primeiro da lista;
  * compara datastore x arquivo e roda a MESMA normalização do app, mostrando o diagnóstico.
"""
import argparse
import asyncio
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import httpx  # noqa: E402

from app.ckan import CkanError, fetch_all_records, fetch_csv_records, find_current_resource  # noqa: E402
from app.config import Settings  # noqa: E402
from app.normalize import fold, normalize_records  # noqa: E402

CONHECIDOS = [  # (slug do dataset, tipo padrão se o dataset não tiver a coluna tipo_unidade)
    ("rede-de-atencao-a-saude-no-recife", None),
    ("unidades-saude-da-familia-usf", "USF"),
    ("unidades-especializadas", "Centro Especializado"),
]
COLUNAS_ESPERADAS = [
    "tipo_unidade", "nome_oficial", "rpa", "distrito_sanitario", "microregiao", "cnes", "cod_nat", "tipo_servico",
    "endereco", "bairro", "fone", "especialidade", "como_usar", "horario", "ordem", "latitude", "longitude",
]
PALAVRAS_CHAVE = ["unidade", "ubs", "usf", "hospital", "policlinica", "maternidade", "estabelecimento", "nasf", "sadt", "caps", "upa"]


def titulo(txt: str) -> None:
    print(f"\n{'=' * 78}\n{txt}\n{'=' * 78}")


def colunas_norm(rows: list[dict]) -> list[str]:
    return [fold(k).replace(" ", "_") for k in (rows[0].keys() if rows else [])]


async def pegar_recurso(cfg: Settings, slug: str) -> dict | None:
    cfg = cfg.model_copy(update={"ckan_dataset_slug": slug})
    return await find_current_resource(cfg)


async def conferir_dataset(cfg: Settings, slug: str, tipo_padrao: str | None, salvar: Path | None) -> dict:
    titulo(f"Dataset: {slug}")
    resumo: dict = {"slug": slug, "ok": False}
    recurso = await pegar_recurso(cfg, slug)
    if not recurso:
        print("  [FALHA] package_show não devolveu um recurso CSV (slug mudou? portal fora do ar?).")
        return resumo
    print(f"  recurso CSV atual : {recurso['id']}  (datastore ativo: {recurso['datastore_active']})")
    print(f"  arquivo           : {recurso.get('url')}")
    resumo.update(resource_id=recurso["id"], url=recurso.get("url"))

    linhas = None
    if recurso.get("url"):
        try:
            linhas = await fetch_csv_records(cfg, recurso["url"])
            print(f"  [OK] arquivo CSV baixado: {len(linhas)} linhas")
        except CkanError as exc:
            print(f"  [AVISO] não consegui baixar o arquivo: {exc}")
    try:
        ds = await fetch_all_records(cfg, None, recurso["id"])
        print(f"  [OK] datastore_search: {len(ds)} linhas")
        if linhas is not None and len(ds) != len(linhas):
            print(f"  [AVISO] datastore ({len(ds)}) e arquivo ({len(linhas)}) têm tamanhos diferentes: o datastore pode estar incompleto.")
        linhas = linhas or ds
    except CkanError as exc:
        print(f"  [AVISO] datastore_search indisponível: {exc}")
    if not linhas:
        print("  [FALHA] nenhuma linha obtida por nenhum caminho.")
        return resumo

    cols = colunas_norm(linhas)
    esperadas = [c for c in COLUNAS_ESPERADAS if not (tipo_padrao and c == "tipo_unidade")]
    faltando = [c for c in esperadas if c not in cols]
    extras = [c for c in cols if c not in COLUNAS_ESPERADAS and c not in ("_id", "")]
    print(f"  colunas ({len(cols)}): {cols}")
    print(f"  faltando: {faltando or 'nenhuma'} | extras: {extras or 'nenhuma'}")
    for r in linhas[:2]:
        n = {fold(k).replace(" ", "_"): v for k, v in r.items()}
        print(f"  amostra: {n.get('nome_oficial')!r} | {n.get('tipo_unidade')!r} | {n.get('bairro')!r} | lat={n.get('latitude')!r} lng={n.get('longitude')!r}")

    if tipo_padrao is None:  # só o principal passa pela normalização completa
        tipos = Counter(str({fold(k).replace(' ', '_'): v for k, v in r.items()}.get("tipo_unidade") or "(vazio)") for r in linhas)
        print(f"  tipo_unidade (top 10): {dict(tipos.most_common(10))}")
        units, diag = normalize_records(linhas, cfg)
        com_geo = sum(1 for u in units if u["lat"] is not None)
        print(f"\n  >>> O VemSUS mostraria {com_geo} de {len(units)} unidades (sem coordenada válida: {len(units) - com_geo}; "
              f"estas só aparecem se o geocodificador do backend resolver pelo endereço)")
        print(f"  >>> por tipo: {diag['units_by_type']}")
        print(f"  >>> tipos NÃO reconhecidos (viram 'Centro de Saúde'): {diag['unmapped_type_values'] or 'nenhum'}")
        print(f"  >>> coordenadas corrigidas: {diag['coords_fixed']} | inválidas: {diag['coords_invalid']} | "
              f"linhas sem nome: {diag['rows_skipped_no_name']}")
        resumo["diagnostico"] = diag
    resumo.update(ok=True, linhas=len(linhas), colunas=cols, faltando=faltando)

    if salvar:
        salvar.mkdir(parents=True, exist_ok=True)
        destino = salvar / f"{slug}.csv"
        with destino.open("w", newline="", encoding="utf-8-sig") as fh:
            w = csv.DictWriter(fh, fieldnames=list(linhas[0].keys()), extrasaction="ignore")
            w.writeheader()
            w.writerows(linhas)
        print(f"  salvo em {destino}")
    return resumo


async def descobrir(cfg: Settings, grupo: str) -> None:
    titulo(f'Descoberta: datasets do grupo "{grupo}" que parecem listas de unidades')
    base = f"{cfg.ckan_base_url.rstrip('/')}{cfg.ckan_api_path}"
    async with httpx.AsyncClient(timeout=cfg.ckan_timeout_s, follow_redirects=True) as c:
        r = await c.get(f"{base}/package_search", params={"fq": f"groups:{grupo}", "rows": 100})
        r.raise_for_status()
        achados = r.json()["result"]["results"]
        if not achados:
            g = await c.get(f"{base}/group_list")
            nomes = g.json().get("result", []) if g.status_code == 200 else []
            print(f'  Nenhum dataset no grupo "{grupo}". Grupos existentes: {nomes[:30]}')
            return
    padrao = re.compile(r"\b(" + "|".join(PALAVRAS_CHAVE) + r")\b")
    candidatos = [d for d in achados if padrao.search(fold(f"{d.get('title', '')} {d.get('notes', '')}"))]
    print(f"  {len(achados)} datasets no grupo; {len(candidatos)} candidatos:")
    for d in candidatos:
        fmts = sorted({str(x.get("format", "")).upper() for x in d.get("resources", []) if x.get("format")})
        print(f"   - {d.get('title')}  [{d.get('name')}]  formatos: {fmts}")


async def principal(args: argparse.Namespace) -> int:
    cfg = Settings(_env_file=None, ckan_base_url=args.base, ckan_timeout_s=args.timeout)
    salvar = Path(args.salvar) if args.salvar else None
    resultados = []
    try:
        for slug, tipo in CONHECIDOS:
            resultados.append(await conferir_dataset(cfg, slug, tipo, salvar))
        if args.descobrir:
            await descobrir(cfg, args.grupo)
    except httpx.HTTPError as exc:
        print(f"\n[ERRO DE REDE] não alcancei {args.base}: {exc}\n"
              "Este computador/rede consegue abrir o portal no navegador? Teste outra rede. Sem acesso, nada daqui funciona.")
        return 2
    if salvar:
        (salvar / "resumo.json").write_text(json.dumps(resultados, ensure_ascii=False, indent=2), encoding="utf-8")
    ok = resultados and resultados[0]["ok"]
    titulo("RESULTADO: " + ("o dataset principal chegou. Linhas reais alcançadas." if ok else "o dataset principal NÃO chegou."))
    return 0 if ok else 1


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default="https://dados.recife.pe.gov.br")
    ap.add_argument("--grupo", default="saude")
    ap.add_argument("--descobrir", action="store_true")
    ap.add_argument("--salvar")
    ap.add_argument("--timeout", type=float, default=30.0)
    sys.exit(asyncio.run(principal(ap.parse_args())))
