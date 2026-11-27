// Servidor local que expõe as funções de api/ exatamente como a Vercel (sem precisar de conta nem de Python).
// Uso:  pnpm dev:api   (porta 8000)   e, em outro terminal,  pnpm dev   (o Vite encaminha /api para cá)
import http from 'node:http';
import diagnostico from '../api/diagnostico.js';
import meta from '../api/meta.js';
import units from '../api/units.js';

const routes = { '/api/units': units, '/api/meta': meta, '/api/diagnostico': diagnostico };

http.createServer(async (req, res) => {
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (obj) => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(obj)); };
  const handler = routes[new URL(req.url, 'http://x').pathname];
  if (!handler) { res.statusCode = 404; return res.end('Not found'); }
  try { await handler(req, res); } catch (err) { res.statusCode = 500; res.end(String(err)); }
}).listen(Number(process.env.PORT || 8000), () => console.log(`API local em http://localhost:${process.env.PORT || 8000}/api/meta`));
