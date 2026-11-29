// node --test tests/   (sem dependências). Garante que o modo Vercel (JS) == backend Python e que o fallback funciona.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import diagnostico from '../api/diagnostico.js';
import meta from '../api/meta.js';
import units from '../api/units.js';
import { decodeCsvBytes, fetchMainRecords, getConfig, normalizeRecords, parseCsv, publicUnit, resetCache } from '../api/_lib/vemsus.js';

const golden = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8'));
const cfg = getConfig({});
const BASE = 'https://dados.recife.pe.gov.br';
const OLD_ID = 'c960077b-640c-4cbc-9fac-01be82bf54d9';
const COLS = ['tipo_unidade', 'nome_oficial', 'rpa', 'distrito_sanitario', 'microregiao', 'cnes', 'cod_nat', 'tipo_servico', 'endereço', 'bairro', 'fone', 'especialidade', 'como_usar', 'horario', 'ordem', 'latitude', 'longitude'];

const csvBytes = (rows, delim = ';') => {
  const esc = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[;,"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const text = [COLS.join(delim), ...rows.map((r) => COLS.map((c) => esc(r[c])).join(delim))].join('\r\n');
  // Windows-1252: é, ç, ã etc. cabem em 1 byte. Os poucos caracteres fora dele viram '?': ok para este teste.
  return Uint8Array.from([...text].map((ch) => (ch.charCodeAt(0) < 256 ? ch.charCodeAt(0) : 63)));
};
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });

describe('paridade com o normalizador Python', () => {
  const { units: got, diag } = normalizeRecords(golden.rows, cfg);
  it('unidades públicas idênticas (campo a campo)', () => {
    const located = got.filter((u) => u.lat !== null).map(publicUnit).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    assert.equal(located.length, golden.expected_units.length);
    located.forEach((u, i) => {
      const e = golden.expected_units[i];
      assert.equal(u.lat === null, e.lat === null);
      assert.ok(Math.abs(u.lat - e.lat) < 1e-6 && Math.abs(u.lng - e.lng) < 1e-6, `${u.name}: coordenadas`);
      assert.deepEqual({ ...u, lat: 0, lng: 0 }, { ...e, lat: 0, lng: 0 }, u.name);
    });
  });
  it('unidades sem coordenada e diagnóstico idênticos', () => {
    assert.deepEqual(got.filter((u) => u.lat === null).map((u) => u.id).sort(), golden.unlocated_ids);
    for (const [k, v] of Object.entries(golden.expected_diag)) assert.deepEqual(diag[k], v, `diag.${k}`);
  });
});

describe('CSV', () => {
  it('decodifica UTF-8 (com BOM) e Windows-1252', () => {
    assert.equal(decodeCsvBytes(new Uint8Array([0xef, 0xbb, 0xbf, ...Buffer.from('endereço')])), 'endereço');
    assert.equal(decodeCsvBytes(new Uint8Array([0x65, 0x6e, 0x64, 0x65, 0x72, 0x65, 0xe7, 0x6f])), 'endereço');
  });
  it('lê ; e , com aspas, vírgula no campo e quebra de linha entre aspas', () => {
    assert.deepEqual(parseCsv('a;b\r\n1;2\r\n'), [{ a: '1', b: '2' }]);
    assert.deepEqual(parseCsv('a,b\n"x, y","l1\nl2"\n'), [{ a: 'x, y', b: 'l1\nl2' }]);
    assert.deepEqual(parseCsv('a,b\n"diz ""oi""",2\n\n'), [{ a: 'diz "oi"', b: '2' }]);
  });
});

// linhas no formato do datastore (as 17 colunas); a linha de chaves "estranhas" só serve ao teste de paridade
const mockRows = golden.rows.filter((r) => 'nome_oficial' in r).map((r) => Object.fromEntries(COLS.map((c) => [c, r[c] ?? r[c === 'endereço' ? 'endereco' : c] ?? null])));
const mockLocated = normalizeRecords(mockRows, cfg).units.filter((u) => u.lat !== null).length;

function portal({ datastore = 'ok', csvUrl = `${BASE}/dataset/x/resource/y/download/rede.csv`, currentId = OLD_ID } = {}) {
  const calls = [];
  const rows = mockRows;
  const impl = async (url, init = {}) => {
    calls.push(String(url));
    if (String(url).endsWith('/package_show')) return json({ success: true, result: { resources: [{ id: currentId, format: 'CSV', datastore_active: datastore === 'ok', url: csvUrl }, { id: 'meta', format: 'JSON', datastore_active: false }] } });
    if (String(url).endsWith('/datastore_search')) {
      const body = JSON.parse(init.body);
      if (datastore === 'ok' && body.resource_id === currentId) return json({ success: true, result: { records: rows.slice(body.offset, body.offset + body.limit), total: rows.length } });
      return json({ success: false }, 404);
    }
    return new Response(csvBytes(rows), { status: 200 });
  };
  return { impl, calls };
}

describe('cadeia de busca dos dados', () => {
  it('datastore com o ID configurado', async () => {
    const { impl } = portal();
    const { fetched, records } = await fetchMainRecords({ cfg, fetchImpl: impl });
    assert.equal(fetched.via, 'datastore');
    assert.equal(records.length, mockRows.length);
  });
  it('ID mudou: acha o recurso atual pelo dataset', async () => {
    const { impl } = portal({ currentId: '11111111-2222-3333-4444-555555555555' });
    const { fetched } = await fetchMainRecords({ cfg, fetchImpl: impl });
    assert.deepEqual([fetched.via, fetched.resource_id], ['datastore-atual', '11111111-2222-3333-4444-555555555555']);
  });
  it('datastore inativo: baixa o arquivo CSV (Windows-1252, ;) e os acentos sobrevivem', async () => {
    const { impl } = portal({ datastore: 'off' });
    const { fetched, records } = await fetchMainRecords({ cfg, fetchImpl: impl });
    assert.equal(fetched.via, 'csv');
    const { units: us } = normalizeRecords(records, cfg);
    assert.ok(us.some((u) => u.name === 'Policlínica Salomão Kelner'));
  });
  it('recusa URL de arquivo de outro host', async () => {
    const { impl } = portal({ datastore: 'off', csvUrl: 'https://evil.example.com/a.csv' });
    await assert.rejects(fetchMainRecords({ cfg, fetchImpl: impl }), /fora do portal/);
  });
});

describe('datasets complementares', () => {
  it('aplica o tipo, une por CNES e conta unidades que só existem nos complementares; falha de um não derruba', async () => {
    const usf = { nome_oficial: 'USF Nova', cnes: 2499999, 'endereço': 'Rua Z, 1', bairro: 'Água Fria', tipo_servico: 'Vacinação', latitude: -8.01, longitude: -34.89 };
    const dup = { ...mockRows.find((r) => r.cnes === 2400001), tipo_unidade: undefined, tipo_servico: 'Saúde da criança' };
    delete dup.tipo_unidade;
    const impl = async (url, init = {}) => {
      if (String(url).endsWith('/datastore_search')) {
        const { resource_id: id } = JSON.parse(init.body);
        if (id === 'usf-id') return json({ success: true, result: { records: [usf, dup], total: 2 } });
        if (id === 'quebrado') return json({ success: false }, 404);
        return json({ success: true, result: { records: mockRows, total: mockRows.length } });
      }
      return json({}, 404);
    };
    const { loadUnits } = await import('../api/_lib/vemsus.js');
    const c = getConfig({ CKAN_RESOURCE_ID: 'main', CKAN_EXTRA_RESOURCES: 'usf-id:Unidade de Saúde da Família, quebrado:USF' });
    assert.deepEqual(c.extraResources, [{ id: 'usf-id', tipo: 'Unidade de Saúde da Família' }, { id: 'quebrado', tipo: 'USF' }]);
    const d = await loadUnits({ cfg: c, fetchImpl: impl });
    assert.equal(d.units.find((u) => u.cnes === '2499999').type, 'USF');
    assert.ok(d.units.find((u) => u.cnes === '2400001').services.includes('Saúde da Criança')); // serviço do complementar somou
    assert.equal(d.diag.units_only_in_extra, 1);
    assert.deepEqual(d.diag.extra_resources_failed, ['quebrado']);
    assert.ok(!d.columns.includes('__extra'));
  });
});

describe('rotas (mesmo contrato da API Python)', () => {
  const realFetch = globalThis.fetch;
  beforeEach(() => resetCache());
  afterEach(() => { globalThis.fetch = realFetch; });
  const call = async (handler, url = '/api/x') => {
    const out = { headers: {} };
    const res = { setHeader: (k, v) => { out.headers[k] = v; }, status: (c) => { out.status = c; return res; }, json: (b) => { out.body = b; } };
    await handler({ url }, res);
    return out;
  };

  it('units: total, unidades públicas, ordem por nome, limit e cache de CDN', async () => {
    globalThis.fetch = portal().impl;
    const r = await call(units, '/api/units?limit=3');
    assert.equal(r.status, 200);
    assert.equal(r.body.total, mockLocated);
    assert.equal(r.body.units.length, 3);
    assert.ok(r.body.units.every((u) => u.lat !== null && u.status === 'unknown' && u.dataSource === 'official'));
    assert.match(r.headers['Cache-Control'], /s-maxage=3600/);
  });
  it('meta: campos que o rodapé usa', async () => {
    globalThis.fetch = portal().impl;
    const { body } = await call(meta);
    assert.equal(body.ready, true);
    assert.match(body.lastSync, /^\d{4}-\d\d-\d\dT/);
    assert.equal(body.datasetUrl, `${BASE}/dataset/rede-de-atencao-a-saude-no-recife`);
  });
  it('diagnostico: mostra por onde vieram as linhas e as colunas', async () => {
    globalThis.fetch = portal().impl;
    const { body } = await call(diagnostico);
    assert.equal(body.conseguiu_linhas_reais, true);
    assert.equal(body.obtido_por.via, 'datastore');
    assert.deepEqual(body.colunas.faltando, []);
  });
  it('portal fora do ar sem cópia anterior: 502 sem cache (a tela mostra "Tentar novamente")', async () => {
    globalThis.fetch = async () => json({ success: false }, 404);
    const r = await call(units);
    assert.equal(r.status, 502);
    assert.equal(r.headers['Cache-Control'], 'no-store');
  });
  it('portal cai depois de uma carga boa: serve a última boa (stale) em vez de erro', async () => {
    globalThis.fetch = portal().impl;
    await call(units);
    globalThis.fetch = async () => json({ success: false }, 404);
    const stale = await import('../api/_lib/vemsus.js');
    const v = await stale.getUnits({ cfg: { ...cfg, cacheTtlMs: -1 } }); // força renovar
    assert.equal(v.stale, true);
    assert.ok(v.units.length > 0);
  });
});
