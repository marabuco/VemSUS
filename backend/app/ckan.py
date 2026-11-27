"""Cliente do CKAN do Recife (datastore_search), com paginação e retentativas."""
import asyncio
import csv
import io
from urllib.parse import urlparse

import httpx

from .config import Settings


class CkanError(RuntimeError):
    pass


class CkanFatal(CkanError):
    """Erro que não adianta repetir (acesso negado, recurso inexistente)."""


async def fetch_all_records(
    settings: Settings, transport: httpx.AsyncBaseTransport | None = None, resource_id: str | None = None
) -> list[dict]:
    url = f"{settings.ckan_base_url.rstrip('/')}{settings.ckan_api_path}/datastore_search"
    headers = _headers(settings)

    records: list[dict] = []
    offset = 0
    async with httpx.AsyncClient(
        timeout=settings.ckan_timeout_s, transport=transport, follow_redirects=True
    ) as client:
        for _page in range(500):  # trava de segurança
            body = {
                "resource_id": resource_id or settings.ckan_resource_id,
                "limit": settings.ckan_page_size,
                "offset": offset,
            }
            payload = await _post(client, url, headers, body)
            result = payload.get("result") or {}
            page = result.get("records") or []
            records.extend(page)
            offset += len(page)
            total = result.get("total")
            if not page or (isinstance(total, int) and offset >= total):
                break
    if not records:
        raise CkanError("O CKAN respondeu sem registros.")
    return records


async def _post(client: httpx.AsyncClient, url: str, headers: dict, body: dict) -> dict:
    last: Exception | None = None
    for attempt in range(4):
        try:
            resp = await client.post(url, headers=headers, json=body)
            if resp.status_code >= 500 or resp.status_code == 429:
                raise CkanError(f"HTTP {resp.status_code}")
            if resp.status_code in (401, 403):
                raise CkanFatal(f"Acesso negado pelo CKAN (HTTP {resp.status_code}). Verifique CKAN_API_TOKEN.")
            if resp.status_code == 404:
                raise CkanFatal("Recurso não encontrado no CKAN (HTTP 404): o resource_id pode ter mudado.")
            resp.raise_for_status()
            data = resp.json()
            if not data.get("success"):
                raise CkanError(f"CKAN retornou success=false: {data.get('error')}")
            return data
        except (httpx.HTTPError, CkanError, ValueError) as exc:
            last = exc
            if isinstance(exc, CkanFatal):
                break  # não adianta tentar de novo
            await asyncio.sleep(0.5 * 2**attempt)
    raise CkanError(f"Falha ao consultar o CKAN: {last}")


async def find_current_resource(settings: Settings, transport: httpx.AsyncBaseTransport | None = None) -> dict | None:
    """Pergunta ao CKAN qual é hoje o recurso CSV do dataset: {"id", "url", "datastore_active"} ou None.

    A Prefeitura já trocou o resource_id uma vez ao reenviar o arquivo (o metadado oficial ainda cita o antigo);
    sem isto o app continuaria servindo o snapshot velho para sempre, sem avisar.
    """
    url = f"{settings.ckan_base_url.rstrip('/')}{settings.ckan_api_path}/package_show"
    try:
        async with httpx.AsyncClient(timeout=settings.ckan_timeout_s, transport=transport, follow_redirects=True) as client:
            payload = await _post(client, url, _headers(settings), {"id": settings.ckan_dataset_slug})
    except CkanError:
        return None
    resources = [
        r for r in (payload.get("result") or {}).get("resources", [])
        if str(r.get("format", "")).lower() == "csv" and r.get("id")
    ]
    # prefere datastore ativo e o mais recente
    resources.sort(key=lambda r: (bool(r.get("datastore_active")), str(r.get("last_modified") or r.get("created") or "")), reverse=True)
    if not resources:
        return None
    r = resources[0]
    return {"id": r["id"], "url": r.get("url"), "datastore_active": bool(r.get("datastore_active"))}


def _headers(settings: Settings) -> dict:
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if settings.ckan_api_token:
        headers["Authorization"] = settings.ckan_api_token
    return headers


def decode_csv_bytes(raw: bytes) -> str:
    """UTF-8 (com ou sem BOM); se não for, Windows-1252 (padrão de planilhas brasileiras)."""
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        return raw.decode("cp1252", errors="replace")


def parse_csv(text: str) -> list[dict]:
    first = text.split("\n", 1)[0]
    delimiter = ";" if first.count(";") > first.count(",") else ","
    return [dict(r) for r in csv.DictReader(io.StringIO(text), delimiter=delimiter)]


async def fetch_csv_records(
    settings: Settings, file_url: str, transport: httpx.AsyncBaseTransport | None = None
) -> list[dict]:
    """Baixa o ARQUIVO CSV do recurso (alternativa ao datastore, que pode estar inativo ou desatualizado).

    Só aceita URLs do mesmo host do portal configurado: o endereço vem de uma resposta da API e não deve
    levar o servidor a requisitar hosts arbitrários."""
    if urlparse(file_url).hostname != urlparse(settings.ckan_base_url).hostname:
        raise CkanFatal(f"URL do arquivo fora do portal configurado: {file_url}")
    headers = {"Accept": "text/csv,*/*"}
    if settings.ckan_api_token:
        headers["Authorization"] = settings.ckan_api_token
    last: Exception | None = None
    async with httpx.AsyncClient(timeout=settings.ckan_timeout_s, transport=transport, follow_redirects=True) as client:
        for attempt in range(3):
            try:
                resp = await client.get(file_url, headers=headers)
                if resp.status_code >= 500 or resp.status_code == 429:
                    raise CkanError(f"HTTP {resp.status_code}")
                resp.raise_for_status()
                rows = parse_csv(decode_csv_bytes(resp.content))
                if not rows:
                    raise CkanError("O arquivo CSV veio sem linhas.")
                return rows
            except (httpx.HTTPError, CkanError) as exc:
                last = exc
                await asyncio.sleep(0.5 * 2**attempt)
    raise CkanError(f"Falha ao baixar o CSV: {last}")


async def fetch_main_records(
    settings: Settings, transport: httpx.AsyncBaseTransport | None = None
) -> tuple[list[dict], dict]:
    """Cadeia de tentativas para o dataset principal. Devolve (linhas, como foram obtidas).

    1) datastore com o CKAN_RESOURCE_ID  2) datastore com o recurso atual (se o ID mudou)
    3) arquivo CSV do recurso atual (se o datastore estiver inativo)."""
    try:
        return await fetch_all_records(settings, transport), {"via": "datastore", "resource_id": settings.ckan_resource_id}
    except CkanError as first_error:
        current = await find_current_resource(settings, transport)
        if not current:
            raise
        if current["id"] != settings.ckan_resource_id:
            try:
                return (await fetch_all_records(settings, transport, current["id"]),
                        {"via": "datastore-atual", "resource_id": current["id"]})
            except CkanError:
                pass
        if current.get("url"):
            return (await fetch_csv_records(settings, current["url"], transport),
                    {"via": "csv", "resource_id": current["id"], "url": current["url"]})
        raise first_error
