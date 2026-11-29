// GET /api/meta  ->  origem, licença e data da última consulta ao portal (usado no rodapé do site).
import { CACHE_HEADER, getConfig, getUnits, sendError } from './_lib/vemsus.js';

export default async function handler(_req, res) {
  try {
    const data = await getUnits();
    res.setHeader('Cache-Control', CACHE_HEADER);
    res.status(200).json({
      source: 'Prefeitura do Recife — Portal de Dados Abertos',
      dataset: 'Rede de atenção à saúde no Recife',
      datasetUrl: `${getConfig().baseUrl}/dataset/${getConfig().slug}`,
      license: 'ODbL — Open Data Commons Open Database License',
      unitsServed: data.units.filter((u) => u.lat !== null).length,
      unitsWithoutLocation: data.units.filter((u) => u.lat === null).length,
      approximateLocation: 0, // neste modo não há geocodificação por endereço
      lastSync: data.fetchedAt,
      ready: true,
    });
  } catch (err) {
    sendError(res, err);
  }
}
