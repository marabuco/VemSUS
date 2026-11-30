# VemSUS

Localizador de serviços do SUS no Recife. Frontend React + Vite + Tailwind + Leaflet (`frontend/`), dados dos Dados Abertos da
Prefeitura. Dois jeitos de rodar a API (mesmo contrato, mesmos resultados):

| Modo | Onde | Quando usar |
|---|---|---|
| **Vercel / Node** (`frontend/api/`) | Vercel ou `pnpm dev:api` | Protótipo rápido, sem Docker nem Python. **Passo a passo: `docs/VERCEL.md`** |
| **Python + Docker** (`backend/`, `deploy/`) | VPS com Caddy (HTTPS) | Produção com banco (SQLite, ou PostgreSQL opcional), geocodificação por endereço, sincronização diária |

## Estrutura
| Pasta | Conteúdo |
|---|---|
| `frontend/` | Site (pnpm) + `api/` (funções para a Vercel). A busca e a distância rodam no navegador; a localização nunca vai ao servidor |
| `backend/` | API FastAPI, sincronização com o CKAN, SQLite, testes, `scripts/explorar_portal.py` |
| `deploy/` | `docker-compose.yml` + `Caddyfile` |
| `docs/` | `GITHUB.md`, `VERCEL.md`, `DOMINIO_E_PUBLICACAO.md`, `FONTES_DE_DADOS.md`, `FALHAS_CORRIGIDAS.md`; `design/` = material de design (fora do site) |

## Console: as linhas reais do portal chegam?
```bash
cd frontend && pnpm install
pnpm check:data                 # Node: busca no portal e resume (unidades, tipos, coordenadas, colunas)
cd ../backend && pip install -r requirements.txt
python scripts/explorar_portal.py --descobrir     # Python: confere os 3 datasets, simula o sync, lista outros do grupo saúde
```

## Rodar localmente (sem Python)
```bash
cd frontend
pnpm dev:api      # terminal 1: API em http://localhost:8000
pnpm dev          # terminal 2: site em http://localhost:8443
pnpm test:api     # 14 testes (paridade com o Python, CSV, fallback, rotas)
pnpm typecheck && pnpm build
```

## Rodar localmente (com Python)
```bash
cd backend && cp .env.example .env            # preencha ADMIN_TOKEN (>= 16 caracteres)
pip install -r requirements-dev.txt
python -m uvicorn app.main:app --port 8000     # sincroniza ao subir
python -m pytest                               # SQLite (padrão); com TEST_DATABASE_URL=postgresql://... roda a mesma suíte no Postgres
python scripts/gerar_golden.py                 # regenera frontend/tests/golden.json se mudar regras de normalização
```

## Publicar
* Teste rápido na Vercel: `docs/VERCEL.md`.
* VPS + domínio, URL temporária alternativa e checklist: `docs/DOMINIO_E_PUBLICACAO.md`.
* Banco: SQLite é o padrão; PostgreSQL é opcional (`DATABASE_URL`): `docs/POSTGRES.md`.
* Git, commits, Pull Requests e versões (SemVer): `docs/GITHUB.md`. Histórico de versões: `CHANGELOG.md`.
* Antes de divulgar: `docs/FONTES_DE_DADOS.md` e `docs/FALHAS_CORRIGIDAS.md`.

> O site sai com `noindex` (não aparece no Google). Para divulgar, troque `robots.index` para `true` em
> `frontend/.figma/make/site.json`.
