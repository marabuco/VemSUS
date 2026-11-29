// GET /api/diagnostico  ->  prova de que as LINHAS REAIS chegaram: por onde vieram, colunas, tipos, coordenadas.
// Não expõe segredos (os dados são públicos). Abra no navegador depois de publicar.
import { COLUNAS_ESPERADAS, getUnits, sendError } from './_lib/vemsus.js';

export default async function handler(_req, res) {
  try {
    const data = await getUnits();
    const { columns } = data;
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    res.status(200).json({
      conseguiu_linhas_reais: true,
      obtido_por: data.diag.fetched, // datastore | datastore-atual | csv
      consultado_em: data.fetchedAt,
      dados_antigos_servidos_por_falha: Boolean(data.stale), staleReason: data.staleReason ?? null,
      colunas: {
        encontradas: columns,
        faltando: COLUNAS_ESPERADAS.filter((c) => !columns.includes(c)),
        extras: columns.filter((c) => !COLUNAS_ESPERADAS.includes(c) && c !== '_id'),
      },
      diagnostico: data.diag,
    });
  } catch (err) {
    sendError(res, err);
  }
}
