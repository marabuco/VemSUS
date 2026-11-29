// GET /api/units?limit=1000  ->  { total, units }  (mesmo contrato da API Python; q/services/type são ignorados:
// a busca roda no navegador, e a localização do usuário nunca chega aqui).
import { CACHE_HEADER, getUnits, publicUnit, sendError } from './_lib/vemsus.js';

export default async function handler(req, res) {
  try {
    const data = await getUnits();
    let limit = parseInt(new URL(req.url, 'http://x').searchParams.get('limit') ?? '200', 10);
    if (!Number.isFinite(limit) || limit < 1) limit = 200;
    limit = Math.min(limit, 1000);
    const located = data.units.filter((u) => u.lat !== null).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    res.setHeader('Cache-Control', CACHE_HEADER);
    res.status(200).json({ total: located.length, units: located.slice(0, limit).map(publicUnit) });
  } catch (err) {
    sendError(res, err);
  }
}
