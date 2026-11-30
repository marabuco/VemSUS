// Núcleo da API "modo Vercel": busca o dataset no CKAN do Recife e entrega as unidades no MESMO formato da API Python.
// A pasta api/_lib não vira rota (o prefixo _ é ignorado pela Vercel).
// Mantenha em paridade com backend/app/normalize.py: tests/golden.json é gerado pelo Python e conferido aqui.
import { createHash } from 'node:crypto';

export const NO_ADDRESS = 'Informação não disponível na base oficial.';

export function getConfig(env = process.env) {
  return {
    baseUrl: (env.CKAN_BASE_URL || 'https://dados.recife.pe.gov.br').replace(/\/+$/, ''),
    apiPath: '/api/3/action',
    resourceId: env.CKAN_RESOURCE_ID || 'c960077b-640c-4cbc-9fac-01be82bf54d9',
    slug: env.CKAN_DATASET_SLUG || 'rede-de-atencao-a-saude-no-recife',
    token: env.CKAN_API_TOKEN || '',
    pageSize: 1000,
    timeoutMs: 20000,
    excludeTypePatterns: (env.EXCLUDE_TYPE_PATTERNS ?? 'academia da cidade,conselhos de saude').split(',').map((p) => fold(p)).filter(Boolean),
    geo: { minLat: -8.25, maxLat: -7.85, minLng: -35.1, maxLng: -34.8 }, // caixa que contém o Recife
    cacheTtlMs: 60 * 60 * 1000,
    // Opcional: "resource_id:Tipo,resource_id:Tipo" (datasets USF / Especializadas não têm a coluna tipo_unidade). Ver docs/FONTES_DE_DADOS.md
    extraResources: (env.CKAN_EXTRA_RESOURCES ?? '').split(',').map((part) => {
      const [id, ...tipo] = part.trim().split(':');
      return { id: id.trim(), tipo: tipo.join(':').trim() };
    }).filter((r) => r.id),
  };
}

// ------------------------------------------------------------------------------------------ texto
export function fold(text) {
  if (text === null || text === undefined) return '';
  return String(text).normalize('NFKD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
}
export const clean = (text) => (text === null || text === undefined ? '' : String(text).replace(/\s+/g, ' ').trim());
const rowKeys = (raw) => Object.fromEntries(Object.entries(raw).map(([k, v]) => [fold(k).replace(/ /g, '_'), v]));

// ------------------------------------------------------------------------------------------ tipo / serviços
const TYPE_RULES = [
  ['SAMU', /\bsamu\b|atendimento movel/],
  ['UPA', /\bupa\b|pronto atend/],
  ['CAPS', /\bcaps\b|psicossocial/],
  ['Maternidade', /maternidades?/],
  ['Hospital', /hospita(l|is)/], // o portal escreve "10|Hospitais"
  ['Policlínica', /policlinicas?/],
  ['USF', /\busf\b|saude da familia|\besf\b/],
  ['UBS', /\bubs\b|unidades? basicas?|posto de saude/], // "2.1|Unidades Básicas de Saúde"
  // categorias 6.2.x, 6.3.x e 6.5 da taxonomia do portal
  ['Centro Especializado', /especializad|\bceo\b|\bcer\b|\bcem\b|centros? de referencia|reabilitacao|desenvolvimento infantil|\bsadt\b|apoio diagnostico|testagem e aconselhamento|\bcta\b/],
  ['Centro de Saúde', /centro de saude/],
];

export function detectUnitType(tipoUnidade, nome) {
  for (const source of [fold(tipoUnidade), fold(nome)]) {
    for (const [type, pattern] of TYPE_RULES) if (source && pattern.test(source)) return [type, true];
  }
  return ['Centro de Saúde', false];
}

/** Tipo da unidade olhando TODAS as suas linhas, não só a primeira: vale o tipo reconhecido de maior prioridade (ordem de TYPE_RULES). */
export function resolveUnitType(rows, name) {
  const order = new Map(TYPE_RULES.map(([t], i) => [t, i]));
  let best = null;
  for (const r of rows) {
    const [type, recognized] = detectUnitType(clean(r.tipo_unidade), name);
    if (recognized && (best === null || order.get(type) < order.get(best))) best = type;
  }
  return best ? [best, true] : ['Centro de Saúde', false];
}

const SERVICE_RULES = [
  ['Vacinação', /vacin|imuniza/],
  ['Urgência', /urgenc|emergenc|pronto atend|pronto.socorro/],
  ['Atenção Básica', /atencao basica|atencao primaria|saude da familia|clinico geral|clinica medica/],
  ['Saúde Mental', /mental|psicolog|psiquiatr|psicossocial/],
  ['Saúde Bucal', /bucal|odonto|dentist|dental/],
  ['Saúde da Criança', /crianca|pediatr|infantil/],
  ['Puericultura', /puericult/],
  ['Saúde da Mulher', /mulher|ginecolog|obstetr/],
  ['Saúde do Idoso', /idoso|geriatr/],
  ['Farmácia', /farmaci|dispensacao/],
  ['Exames', /exame|laborator|ultrassom|ultrasson|radiolog|raio.?x|diagnostic|patologia clinica|mamograf/],
  ['Curativos', /curativo/],
  ['Pré-natal', /pre.?natal/],
  ['Planejamento Familiar', /planejamento (familiar|reprodutivo)/],
  ['Doenças Crônicas', /cronic|hipertens|diabet/],
  ['Hipertensão e Diabetes', /hipertens|diabet/],
  ['Reabilitação', /reabilit|fisioterap|fonoaudi|terapia ocupacional/],
  ['Especialidades', /especialidade|cardiolog|ortoped|dermatolog|oftalmolog|neurolog|endocrin|urolog|otorrino|reumatolog|nefrolog|gastro|pneumolog/],
];
const TYPE_IMPLIED_SERVICES = {
  USF: ['Atenção Básica'], UBS: ['Atenção Básica'], UPA: ['Urgência'], SAMU: ['Urgência'], CAPS: ['Saúde Mental'],
  Policlínica: ['Especialidades'], 'Centro Especializado': ['Especialidades'],
};

export function detectServices(unitType, serviceTexts) {
  const found = new Set(TYPE_IMPLIED_SERVICES[unitType] ?? []);
  for (const text of serviceTexts) {
    const folded = fold(text);
    for (const [tag, pattern] of SERVICE_RULES) if (pattern.test(folded)) found.add(tag);
  }
  const order = new Map(SERVICE_RULES.map(([tag], i) => [tag, i]));
  return [...found].sort((a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99));
}

// ------------------------------------------------------------------------------------------ coordenadas
function parseCoord(value) {
  if (value === null || value === undefined) return null;
  let num;
  if (typeof value === 'number') num = value;
  else {
    const txt = String(value).trim().replace(/,/g, '.');
    if (!/^[-+]?\d+(\.\d+)?$/.test(txt)) return null;
    num = parseFloat(txt);
  }
  return Number.isNaN(num) || num === 0 ? null : num; // 0 é o valor típico de "sem dado"
}
const round6 = (n) => Math.round(n * 1e6) / 1e6;

export function validateCoords(cfg, latRaw, lngRaw) {
  const lat = parseCoord(latRaw);
  const lng = parseCoord(lngRaw);
  if (lat === null || lng === null) return null;
  const { minLat, maxLat, minLng, maxLng } = cfg.geo;
  const candidates = [[lat, lng], [-Math.abs(lat), -Math.abs(lng)], [lng, lat], [-Math.abs(lng), -Math.abs(lat)]]; // sinal perdido / invertidas
  for (const [a, b] of candidates) if (a >= minLat && a <= maxLat && b >= minLng && b <= maxLng) return [round6(a), round6(b)];
  return null;
}

// ------------------------------------------------------------------------------------------ normalização
function unique(values) {
  const seen = new Set();
  const out = [];
  for (const v of values) {
    const key = fold(v);
    if (v && !seen.has(key)) { seen.add(key); out.push(v); }
  }
  return out;
}

function unitKey(row) {
  const cnes = clean(row.cnes).replace(/\.0+$/, '');
  if (cnes && cnes !== '0') return `cnes-${cnes}`;
  return 'h-' + createHash('sha1').update(`${fold(row.nome_oficial)}|${fold(row.endereco)}`, 'utf8').digest('hex').slice(0, 12);
}

const first = (rows, field) => rows.map((r) => clean(r[field])).find(Boolean) ?? '';

export function normalizeRecords(records, cfg) {
  const groups = new Map();
  const diag = { rows: records.length, rows_skipped_no_name: 0, rows_skipped_excluded_type: 0, unmapped_type_values: {}, unmapped_type_samples: {}, coords_fixed: 0, coords_invalid: 0, units_only_in_extra: 0 };
  for (const raw of records) {
    const row = rowKeys(raw);
    if (!clean(row.nome_oficial)) { diag.rows_skipped_no_name++; continue; }
    if (cfg.excludeTypePatterns.some((p) => fold(row.tipo_unidade).includes(p))) { diag.rows_skipped_excluded_type++; continue; }
    const key = unitKey(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }

  const units = [];
  for (const [key, rows] of groups) {
    const head = rows[0];
    const name = clean(head.nome_oficial);
    const tipoRaw = clean(head.tipo_unidade);
    const [type, recognized] = resolveUnitType(rows, name);
    if (!recognized) {
      const k = tipoRaw || '(vazio)';
      diag.unmapped_type_values[k] = (diag.unmapped_type_values[k] ?? 0) + 1;
      const samples = (diag.unmapped_type_samples[k] ??= []); // até 3 nomes por tipo: ajuda a decidir o que fazer com a categoria
      if (samples.length < 3) samples.push(name);
    }
    const serviceTexts = [
      ...rows.map((r) => clean(r.tipo_unidade)), // "5.5|Unidades de Vacinação", "3|Farmácias da Família"...
      ...rows.map((r) => clean(r.tipo_servico)),
      ...rows.map((r) => clean(r.especialidade)),
      ...rows.map((r) => clean(r.servico)),
    ];
    let coords = null;
    for (const r of rows) {
      coords = validateCoords(cfg, r.latitude, r.longitude);
      if (coords) {
        const raw = [parseCoord(r.latitude), parseCoord(r.longitude)];
        // só conta correção de verdade (sinal ou ordem); arredondar para 6 casas ou trocar vírgula por ponto não é correção
        if (raw[0] === null || raw[1] === null || Math.abs(raw[0] - coords[0]) > 1e-6 || Math.abs(raw[1] - coords[1]) > 1e-6) diag.coords_fixed++;
        break;
      }
    }
    if (!coords) diag.coords_invalid++;
    if (rows.every((r) => r.__extra)) diag.units_only_in_extra++;
    units.push({
      id: key,
      cnes: key.startsWith('cnes-') ? key.slice(5) : null,
      name,
      type,
      address: first(rows, 'endereco') || NO_ADDRESS,
      neighborhood: first(rows, 'bairro'),
      phone: first(rows, 'fone') || null,
      schedule: unique(rows.map((r) => clean(r.horario))).join(' · ') || null,
      lat: coords ? coords[0] : null,
      lng: coords ? coords[1] : null,
      geo_source: coords ? 'official' : 'missing',
      services: detectServices(type, serviceTexts),
      before_visit: unique(rows.map((r) => clean(r.como_usar))).join(' ') || null,
    });
  }
  const top = Object.entries(diag.unmapped_type_values).sort((a, b) => b[1] - a[1]).slice(0, 30);
  diag.unmapped_type_values = Object.fromEntries(top);
  diag.unmapped_type_samples = Object.fromEntries(top.map(([k]) => [k, diag.unmapped_type_samples[k]]));
  const byType = {};
  for (const u of units) byType[u.type] = (byType[u.type] ?? 0) + 1;
  diag.units_by_type = Object.fromEntries(Object.entries(byType).sort((a, b) => b[1] - a[1]));
  diag.units = units.length;
  return { units, diag };
}

/** Formato idêntico ao HealthUnit do frontend (src/types.ts) e ao public_unit() do backend Python. */
export const publicUnit = (u) => ({
  id: u.id, cnes: u.cnes, name: u.name, type: u.type, address: u.address, neighborhood: u.neighborhood || '',
  phone: u.phone || null, schedule: u.schedule || null, lat: u.lat, lng: u.lng, services: u.services,
  beforeVisit: u.before_visit || null,
  status: 'unknown', // o dataset não informa se a unidade está funcionando hoje
  dataSource: 'official', geoSource: u.geo_source,
});

// ------------------------------------------------------------------------------------------ CKAN
export class CkanError extends Error {}
export class CkanFatal extends CkanError {} // não adianta repetir (acesso negado, 404)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function request(url, init, ctx) {
  const { cfg, fetchImpl = globalThis.fetch } = ctx;
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(cfg.timeoutMs), redirect: 'follow' });
      if (res.status === 401 || res.status === 403) throw new CkanFatal(`Acesso negado pelo CKAN (HTTP ${res.status}). Verifique CKAN_API_TOKEN.`);
      if (res.status === 404) throw new CkanFatal('Recurso não encontrado no CKAN (HTTP 404): o resource_id pode ter mudado.');
      if (res.status >= 500 || res.status === 429) throw new CkanError(`HTTP ${res.status}`);
      if (!res.ok) throw new CkanFatal(`HTTP ${res.status}`);
      return res;
    } catch (err) {
      if (err instanceof CkanFatal) throw err;
      last = err;
      await sleep(300 * 3 ** attempt);
    }
  }
  throw new CkanError(`Falha ao consultar o CKAN: ${last?.message ?? last}`);
}

async function ckanPost(action, body, ctx) {
  const { cfg } = ctx;
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (cfg.token) headers.Authorization = cfg.token;
  const res = await request(`${cfg.baseUrl}${cfg.apiPath}/${action}`, { method: 'POST', headers, body: JSON.stringify(body) }, ctx);
  const data = await res.json();
  if (!data.success) throw new CkanError(`CKAN retornou success=false: ${JSON.stringify(data.error)}`);
  return data;
}

export async function fetchDatastore(resourceId, ctx) {
  const records = [];
  let offset = 0;
  for (let page = 0; page < 500; page++) {
    const { result } = await ckanPost('datastore_search', { resource_id: resourceId, limit: ctx.cfg.pageSize, offset }, ctx);
    const rows = result?.records ?? [];
    records.push(...rows);
    offset += rows.length;
    if (!rows.length || (Number.isInteger(result?.total) && offset >= result.total)) break;
  }
  if (!records.length) throw new CkanError('O CKAN respondeu sem registros.');
  return records;
}

/** Qual é HOJE o recurso CSV do dataset ({id, url, datastore_active}) ou null. O resource_id já mudou uma vez no portal. */
export async function findCurrentResource(ctx) {
  let data;
  try { data = await ckanPost('package_show', { id: ctx.cfg.slug }, ctx); } catch (e) { if (e instanceof CkanError) return null; throw e; }
  const csvs = (data.result?.resources ?? []).filter((r) => String(r.format ?? '').toLowerCase() === 'csv' && r.id);
  csvs.sort((a, b) => Number(!!b.datastore_active) - Number(!!a.datastore_active)
    || String(b.last_modified ?? b.created ?? '').localeCompare(String(a.last_modified ?? a.created ?? '')));
  const r = csvs[0];
  return r ? { id: r.id, url: r.url ?? null, datastore_active: !!r.datastore_active } : null;
}

export function decodeCsvBytes(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(bytes); // padrão de planilhas brasileiras
  }
}

export function parseCsv(text) {
  const firstLine = text.split('\n', 1)[0];
  const delim = firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field !== '' || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  const [header, ...body] = rows;
  if (!header) return [];
  return body.filter((r) => r.some((v) => v !== '')).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

/** Baixa o ARQUIVO CSV do recurso. Só aceita URLs do mesmo host do portal (a URL vem de uma resposta da API). */
export async function fetchCsv(fileUrl, ctx) {
  const { cfg } = ctx;
  if (new URL(fileUrl).hostname !== new URL(cfg.baseUrl).hostname) throw new CkanFatal(`URL do arquivo fora do portal configurado: ${fileUrl}`);
  const headers = { Accept: 'text/csv,*/*' };
  if (cfg.token) headers.Authorization = cfg.token;
  const res = await request(fileUrl, { headers }, ctx);
  const rows = parseCsv(decodeCsvBytes(new Uint8Array(await res.arrayBuffer())));
  if (!rows.length) throw new CkanError('O arquivo CSV veio sem linhas.');
  return rows;
}

/** Cadeia: 1) datastore com o CKAN_RESOURCE_ID  2) datastore com o recurso atual  3) arquivo CSV do recurso atual. */
export async function fetchMainRecords(ctx) {
  const { cfg } = ctx;
  try {
    return { records: await fetchDatastore(cfg.resourceId, ctx), fetched: { via: 'datastore', resource_id: cfg.resourceId } };
  } catch (firstError) {
    if (!(firstError instanceof CkanError)) throw firstError;
    const current = await findCurrentResource(ctx);
    if (!current) throw firstError;
    if (current.id !== cfg.resourceId) {
      try { return { records: await fetchDatastore(current.id, ctx), fetched: { via: 'datastore-atual', resource_id: current.id } }; } catch (e) { if (!(e instanceof CkanError)) throw e; }
    }
    if (current.url) return { records: await fetchCsv(current.url, ctx), fetched: { via: 'csv', resource_id: current.id, url: current.url } };
    throw firstError;
  }
}

// ------------------------------------------------------------------------------------------ carga com cache
export async function loadUnits(ctx = {}) {
  const full = { cfg: ctx.cfg ?? getConfig(), fetchImpl: ctx.fetchImpl };
  const { records, fetched } = await fetchMainRecords(full);
  const extrasFailed = [];
  for (const { id, tipo } of full.cfg.extraResources) { // complementares: se falharem, segue sem eles
    try {
      const rows = await fetchDatastore(id, full);
      for (const r of rows) {
        if (!String(r.tipo_unidade ?? '').trim()) r.tipo_unidade = tipo;
        r.__extra = true; // só para o diagnóstico
      }
      records.push(...rows); // depois do principal: em CNES repetido, o cadastro principal prevalece
    } catch (err) {
      if (!(err instanceof CkanError)) throw err;
      extrasFailed.push(id);
    }
  }
  const { units, diag } = normalizeRecords(records, full.cfg);
  if (!units.length) throw new Error('Nenhuma unidade válida após a normalização.');
  const columns = Object.keys(records[0]).filter((k) => k !== '__extra').map((k) => fold(k).replace(/ /g, '_'));
  return { units, diag: { ...diag, fetched, resource_id_used: fetched.resource_id, extra_resources_failed: extrasFailed }, columns, fetchedAt: new Date().toISOString() };
}

let cache = null; // { value, at }
let inflight = null;
export const resetCache = () => { cache = null; inflight = null; };

/** Em instância "quente" reaproveita a carga por 1 h; se a atualização falhar, serve a última boa (stale). */
export async function getUnits(ctx = {}) {
  const cfg = ctx.cfg ?? getConfig();
  if (cache && Date.now() - cache.at < cfg.cacheTtlMs) return cache.value;
  inflight ??= loadUnits({ ...ctx, cfg })
    .then((value) => { cache = { value, at: Date.now() }; return value; })
    .catch((err) => { if (cache) return { ...cache.value, stale: true, staleReason: String(err.message ?? err) }; throw err; })
    .finally(() => { inflight = null; });
  return inflight;
}

export const COLUNAS_ESPERADAS = [
  'tipo_unidade', 'nome_oficial', 'rpa', 'distrito_sanitario', 'microregiao', 'cnes', 'cod_nat', 'tipo_servico',
  'endereco', 'bairro', 'fone', 'especialidade', 'como_usar', 'horario', 'ordem', 'latitude', 'longitude',
];

// ------------------------------------------------------------------------------------------ HTTP
// Cache de CDN: 1 h "fresco" + até 24 h servindo o antigo enquanto atualiza. Protege o portal e deixa o site rápido.
export const CACHE_HEADER = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';

export function sendError(res, err) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(502).json({ error: 'Não foi possível obter os dados oficiais agora.', detail: String(err?.message ?? err) });
}
