# PostgreSQL no VemSUS: avaliação, decisão e como usar

## Decisão em uma frase
**Migrar tudo para Postgres não compensa hoje; suporte opcional a Postgres compensa e já está pronto e testado.**
O SQLite continua sendo o padrão. O Postgres liga com uma variável (`DATABASE_URL`), sem mudar mais nada.

## Por que não migrar tudo
* **Os dados são pequenos:** o dataset tem cerca de 600 KB de CSV, ou seja, algumas centenas de unidades. Medi 1.000 unidades:
  gravar leva ~7 ms no SQLite e ~22 ms no Postgres local; ler leva ~5 ms e ~8 ms.
* **As leituras não passam pelo banco:** `/api/units`, `/api/services` e `/api/health` leem de uma cópia em memória. A última
  sincronização boa também fica em memória (antes, `/api/meta` consultava o banco a cada chamada).
* **Um processo só:** num servidor com Docker e volume, o SQLite faz o mesmo trabalho com menos peças.
* **O custo do Postgres é real:** mais um serviço, uma senha para proteger, backups, custo ou limites de plano gratuito, e um
  banco a mais para subir nos testes e no CI.

## Quando o Postgres passa a compensar
| Situação | Por quê |
|---|---|
| Hospedagem com **disco que se apaga** (planos gratuitos, contêiner sem volume) | O SQLite some a cada reinício e o cache de geocodificação com ele; o Postgres gerenciado persiste |
| **Mais de uma réplica** do backend | Várias réplicas precisam enxergar o mesmo banco |
| Você quer **backups e restauração** prontos do provedor | O SQLite é um arquivo que você mesmo precisa copiar |
| Vão entrar **métricas de busca ou conteúdo editável** | As tabelas já estão modeladas (`evento_busca`, `pagina_institucional`...) |

## O que foi verificado
* **A suíte inteira roda nos dois bancos:** 42 testes passam no SQLite (12 são exclusivos do Postgres e ficam ignorados) e **54 passam
  no PostgreSQL 16 real**, com a mesma lógica de sincronização, API, CSV, datasets complementares e geocodificação.
* **Contrato único da camada de banco** (`tests/test_database_contract.py`): ida e volta de dados, troca de snapshot atômica
  (se a gravação falhar, o último snapshot bom continua intacto), cache de geocodificação e log de sincronização, iguais nos dois.
* **`database/vemsus_schema_postgres.sql`** testado: roda duas vezes sem duplicar, o seed é idêntico ao do SQLite, os 6 tipos de
  dado inválido são rejeitados, as views batem com a API. Também provei que os testes falham quando o script é adulterado.
* **Reconexão automática:** se a conexão cair (ociosidade, reinício do servidor), o backend reconecta e repete a operação.
* **Preparado para pooler** (PgBouncer em modo transação, usado por vários provedores): a conexão não usa comandos preparados no servidor,
  que é o que costuma quebrar nesse modo. **Não testei contra um pooler real.**

**Não verificado:** nenhum provedor gerenciado de verdade, nem o `docker-compose` com o serviço Postgres (não há Docker aqui).

## O que muda no projeto
| Arquivo | Mudança |
|---|---|
| `backend/app/db.py` | Nova classe `PostgresDatabase` com a mesma interface, e `open_database(settings)` que escolhe o banco |
| `backend/app/config.py` | Nova variável `database_url` (vazia = SQLite) |
| `backend/app/main.py` | Usa `open_database`; `/api/meta` lê a última sincronização da memória; `/api/admin/diagnostico` mostra `banco` (`sqlite` ou `postgresql`) |
| `backend/requirements.txt` | `psycopg[binary]` (só é importado se `DATABASE_URL` estiver preenchida) |
| `database/vemsus_schema_postgres.sql` | Versão PostgreSQL do modelo (identity, `jsonb`, `timestamptz`, `boolean`, views com `FILTER`/`LATERAL`) |
| `backend/tests/` | `conftest.py` troca de banco com `TEST_DATABASE_URL`; testes novos de contrato e do esquema Postgres |
| `.github/workflows/ci.yml` | Novo job que roda a mesma suíte contra um Postgres 16 |
| `deploy/docker-compose.yml` | Serviço `postgres` opcional (`--profile postgres`) |
| **Não muda** | Frontend, modo Vercel (`frontend/api`), API pública, Dockerfile |

## Como ligar

### A) Postgres gerenciado (Neon, Supabase, Render, Railway etc.)
Não testei com nenhum deles. Planos gratuitos e limites mudam: confira antes.
1. Crie o banco no provedor e copie a **string de conexão** (`postgresql://usuario:senha@host:5432/banco?sslmode=require`).
2. Coloque em `backend/.env`: `DATABASE_URL=...` (ou nas variáveis de ambiente do provedor onde o backend roda).
3. Reinicie o backend. Ele cria as 3 tabelas sozinho e a primeira sincronização enche o banco.
4. Confira com o `ADMIN_TOKEN`: `GET /api/admin/diagnostico` deve mostrar `"banco": "postgresql"`.

### B) Postgres no mesmo servidor (Docker)
```bash
# backend/.env:  DATABASE_URL=postgresql://vemsus:MESMA_SENHA@postgres:5432/vemsus
cd deploy
POSTGRES_PASSWORD=MESMA_SENHA DOMAIN=seudominio.com.br docker compose --profile postgres up -d --build
```
Sem `--profile postgres` o serviço não sobe e o app usa SQLite. O app reinicia sozinho até o Postgres ficar pronto.

### Aplicar o script do modelo (opcional)
O backend cria `units`, `geocode_cache` e `sync_log` sozinho. O script acrescenta as tabelas de domínio, as views, o seed e as
**restrições** (`CHECK` e chave estrangeira). Para ter as restrições, aplique **antes** da primeira subida do backend:
```bash
psql "$DATABASE_URL" -f database/vemsus_schema_postgres.sql
# sem psql:
python -c "import psycopg,os; c=psycopg.connect(os.environ['DATABASE_URL'],autocommit=True); c.execute(open('database/vemsus_schema_postgres.sql',encoding='utf-8').read()); print('ok')"
```
No Postgres a chave estrangeira é **sempre** aplicada: se o script foi aplicado, um tipo de unidade fora do domínio faz a
sincronização falhar (o último snapshot continua servido). No SQLite isso não acontecia.

## Migrar dados do SQLite
**Quase não há o que migrar:** as unidades são um snapshot da base oficial. Ligue o Postgres e deixe a sincronização rodar.
O que se perde é o cache de geocodificação (o próximo sync geocodifica poucas unidades por rodada). Para copiá-lo,
com o backend já tendo subido uma vez no Postgres (a partir da raiz do repositório):
```bash
python - <<'EOF'
import os, sqlite3, psycopg
rows = sqlite3.connect("backend/data/vemsus.db").execute("SELECT key, lat, lng, fetched_at FROM geocode_cache").fetchall()
with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as dst, dst.cursor() as cur:
    cur.executemany("INSERT INTO geocode_cache (key, lat, lng, fetched_at) VALUES (%s,%s,%s,%s) ON CONFLICT (key) DO NOTHING", rows)
print(len(rows), "entradas copiadas")
EOF
```

## Voltar atrás
Apague `DATABASE_URL` e reinicie: o backend volta ao SQLite. Os dados no Postgres ficam intactos.

## Segurança
* `DATABASE_URL` tem **senha**: só em `backend/.env` (ignorado pelo Git) ou nas variáveis do provedor. Nunca no repositório.
* Use um usuário do banco só do VemSUS. Ele precisa de `CREATE` na primeira subida e depois só de `SELECT/INSERT/UPDATE/DELETE`.
* Exija TLS (`sslmode=require`) em qualquer banco fora da mesma máquina.
* O banco continua sem dado pessoal: sem login, cadastro ou localização do usuário.

## E a Vercel?
O modo Vercel (`frontend/api`) **não usa banco** e este suporte não o altera. Um banco ali resolveria duas perdas já documentadas
(cópia persistente quando o portal cai e **geocodificação por endereço**, cujo cache precisa persistir), mas exigiria portar o
banco, a geocodificação e uma tarefa agendada para JavaScript. **Minha recomendação é esperar:** publique o protótipo, abra
`/api/diagnostico` e veja quantas unidades vêm sem coordenada (`coords_invalid`). Se forem poucas, não vale o custo. Se forem
muitas, esse será o próximo passo, e eu o proponho com esse número real na mão.

## Commits sugeridos
Veja `docs/GITHUB.md` para o fluxo (branch, Pull Request, merge). Em uma branch `feat/postgres-opcional`:
```bash
git add backend/app backend/requirements.txt backend/.env.example
git commit -m "feat(backend): suporte opcional a PostgreSQL (DATABASE_URL) e /api/meta sem consulta ao banco"
git add backend/tests
git commit -m "test(db): contrato único para SQLite e PostgreSQL e testes do esquema Postgres"
git add database
git commit -m "feat(db): esquema PostgreSQL e documentação do modelo atualizada"
git add .github deploy
git commit -m "ci: roda a suíte também contra PostgreSQL 16; compose com Postgres opcional"
git add docs README.md CHANGELOG.md
git commit -m "docs: guia de PostgreSQL e README atualizado"
```
