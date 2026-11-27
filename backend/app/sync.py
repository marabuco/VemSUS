"""Sincronização: CKAN -> normalização -> geocodificação de reserva -> snapshot no banco."""
import asyncio
import logging

import httpx

from .ckan import CkanError, fetch_all_records, fetch_main_records
from .config import Settings
from .db import Database
from .geo import Geocoder
from .normalize import normalize_records

log = logging.getLogger("vemsus.sync")
_lock = asyncio.Lock()


async def run_sync(
    settings: Settings,
    db: Database,
    ckan_transport: httpx.AsyncBaseTransport | None = None,
    geo_transport: httpx.AsyncBaseTransport | None = None,
) -> dict:
    if _lock.locked():
        return {"ok": False, "error": "sincronização já em andamento"}
    async with _lock:
        log_id = db.log_start()
        diag: dict | None = None
        try:
            records, fetched = await fetch_main_records(settings, ckan_transport)  # se tudo falhar, mantém o snapshot
            if fetched["via"] != "datastore":
                log.warning("dataset principal obtido por %s (%s): atualize o .env se for ID novo", fetched["via"], fetched)
            extras_failed: list[str] = []
            for rid, tipo in settings.extra_resources:  # complementares: se falharem, o sync segue sem eles
                try:
                    rows = await fetch_all_records(settings, ckan_transport, rid)
                except Exception as exc:  # noqa: BLE001
                    log.warning("recurso complementar %s indisponível: %s", rid, exc)
                    extras_failed.append(rid)
                    continue
                for r in rows:
                    if not str(r.get("tipo_unidade") or "").strip():
                        r["tipo_unidade"] = tipo
                    r["__extra"] = True  # só para o diagnóstico: quantas unidades só existem nos complementares
                records.extend(rows)  # depois do principal: em CNES repetido, o cadastro principal prevalece
            units, diag = normalize_records(records, settings)
            diag["extra_resources_failed"] = extras_failed
            diag["fetched"] = fetched  # via: datastore | datastore-atual | csv
            diag["resource_id_used"] = fetched["resource_id"]  # se diferir do CKAN_RESOURCE_ID, atualize o .env
            if not units:
                raise RuntimeError("Nenhuma unidade válida após a normalização.")

            geocoder = Geocoder(settings, db, geo_transport)
            geocoded = 0
            for u in units:
                if u["lat"] is None:
                    coords = await geocoder.geocode(u["address"], u["neighborhood"])
                    if coords:
                        u["lat"], u["lng"], u["geo_source"] = coords[0], coords[1], "geocoded"
                        geocoded += 1
            diag["geocoded"] = geocoded

            without_geo = sum(1 for u in units if u["lat"] is None)
            diag["without_geo"] = without_geo
            db.replace_units(units)  # só troca o snapshot se tudo acima deu certo
            db.log_finish(log_id, True, len(units), without_geo, None, diag)
            log.info("sync ok: %s unidades (%s sem coordenada)", len(units), without_geo)
            return {"ok": True, "units": len(units), "without_geo": without_geo, "geocoded": geocoded}
        except Exception as exc:  # noqa: BLE001 - registramos e mantemos o último snapshot bom
            log.exception("sync falhou")
            db.log_finish(log_id, False, 0, 0, str(exc), diag)
            return {"ok": False, "error": str(exc)}
