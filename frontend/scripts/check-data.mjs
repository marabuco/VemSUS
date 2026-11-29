// Teste de console: as linhas reais do portal chegam? Uso:  pnpm check:data
import { COLUNAS_ESPERADAS, loadUnits } from '../api/_lib/vemsus.js';

try {
  const t0 = Date.now();
  const d = await loadUnits();
  const located = d.units.filter((u) => u.lat !== null).length;
  console.log(`\nOK: linhas reais obtidas em ${((Date.now() - t0) / 1000).toFixed(1)} s, por: ${d.diag.fetched.via} (recurso ${d.diag.fetched.resource_id})`);
  console.log(`linhas: ${d.diag.rows} | unidades: ${d.units.length} | com coordenada válida: ${located} | sem: ${d.units.length - located}`);
  console.log('por tipo:', d.diag.units_by_type);
  console.log('tipos não reconhecidos (viram "Centro de Saúde"):', d.diag.unmapped_type_values);
  console.log('colunas faltando:', COLUNAS_ESPERADAS.filter((c) => !d.columns.includes(c)), '| extras:', d.columns.filter((c) => !COLUNAS_ESPERADAS.includes(c) && c !== '_id'));
  const u = d.units.find((x) => x.lat !== null);
  console.log('amostra:', JSON.stringify({ name: u.name, type: u.type, neighborhood: u.neighborhood, services: u.services, lat: u.lat, lng: u.lng }));
} catch (err) {
  console.error(`\nFALHOU: ${err.message}\nEste computador/rede abre ${process.env.CKAN_BASE_URL || 'https://dados.recife.pe.gov.br'} no navegador? Tente outra rede.`);
  process.exit(1);
}
