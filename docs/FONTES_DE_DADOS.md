# Fontes de dados: o que os dicionários confirmam (e o que não)

Os três JSON que acompanham os datasets (`metadados-da-rede-de-atencao...`, `dicionario-...-saude-da-familia`,
`dicionario-...-unidades-especializadas`) são **dicionários de dados**: descrevem colunas, licença e responsáveis.
Eles **não contêm as unidades**. As unidades vêm do CKAN (`datastore_search`) usando o `resource_id`.

## Dataset principal: "Rede de atenção à saúde no Recife"
| Item | Dicionário (metadados) | Portal hoje | Situação |
|---|---|---|---|
| `resource_id` | `d05f6ffa-304b-…` | `c960077b-640c-…` (datastore ativo, atualizado em 04/03/2026) | **O ID mudou.** O app usa `c960077b…` e, se ele deixar de existir (HTTP 404), consulta `package_show` e adota o CSV atual sozinho. Fica registrado em `/api/admin/diagnostico` → `resource_id_used`; atualize o `.env` quando aparecer |
| Colunas | `micro_regiao`, `endereco`, `servico` | `microregiao`, `endereço`; sem `servico` | O leitor ignora acentos e maiúsculas e lê `servico` se existir; `microregiao` não é usada |
| Georreferenciamento | "todos georreferenciados" | idem | Bate com o código; unidades sem coordenada válida são estimadas pelo endereço e marcadas como **aproximadas** |
| Atualização | **Semestral** | última: 04/03/2026 | A base é antiga por natureza: mostre a data (já aparece no rodapé) e mantenha o aviso "confirme com a unidade" |
| Licença | ODbL | ODbL | Citar a fonte (feito no rodapé e em "Sobre") |

## Datasets "Unidades de Saúde da Família" e "Unidades Especializadas"
* São datasets **separados** (`7ec4de7c-004c-4be1-88b1-80b70cf1250a` e `a865a988-4b4f-47e8-8e9e-6eaa9ffe9bbf`), com as mesmas
  colunas **menos `tipo_unidade`**. Por isso o app pede o tipo ao configurá-los.
* **Não está confirmado** que o dataset principal já inclua todas as USF e unidades especializadas. Por isso vêm **desligados**.
* Como decidir (depois do primeiro sync real, `GET /api/admin/diagnostico` com o cabeçalho `X-Admin-Token`):
  1. Veja `units_by_type`. Se o número de USF ou de especializadas estiver baixo para o Recife, ligue os complementares.
  2. No `.env`: `CKAN_EXTRA_RESOURCES=<id>:USF,<id>:Centro Especializado` e reinicie (ou chame `POST /api/admin/sync`).
  3. Confira `units_only_in_extra`: é quantas unidades **só** existem nos complementares. Se for 0, eles não acrescentam nada; desligue.
* União por CNES: os serviços dos complementares se somam ao cadastro principal, que prevalece em nome e endereço.
  Linhas sem CNES e com endereço escrito de outro jeito podem duplicar: confira a lista no mapa depois de ligar.
* Se um complementar falhar, o sync continua sem ele (`extra_resources_failed`). Só o principal derruba a sincronização
  (e, nesse caso, o último snapshot continua sendo servido).

## A rotina de busca (package_search + download de CSV/JSON): dá para alcançar as linhas reais?
**Em princípio sim.** Ela usa endpoints públicos e documentados do CKAN: `package_search` lista datasets, cada recurso traz a `url`
do arquivo, e o arquivo traz as mesmas linhas do datastore. O dataset principal tem recurso CSV com link de download e datastore
ativo. **Não executei contra o portal** (meu ambiente não o alcança), então só se confirma rodando na sua rede:
`python backend/scripts/explorar_portal.py` ou `cd frontend && pnpm check:data`.

O que mudei ao integrá-la, e por quê:
| Ponto da rotina original | Risco | Como ficou |
|---|---|---|
| `fq=groups:saude` | O nome do grupo não foi confirmado; se for outro, volta lista vazia sem aviso | O fluxo principal parte dos **slugs conhecidos** (`rede-de-atencao-a-saude-no-recife`, `unidades-saude-da-familia-usf`, `unidades-especializadas`, confirmados nos metadados). A descoberta por grupo é opcional (`--descobrir`) e, se vier vazia, lista os grupos existentes |
| Filtro por palavra-chave em substring | `upa` casa com "ocupacional"; `unidade` casa com dataset de vacinação | Palavra inteira (`\b`) |
| `pd.read_csv(url, sep=None)` | Encoding padrão UTF-8 pode falhar com CSV exportado de planilha brasileira (Windows-1252); sem timeout | UTF-8 com ou sem BOM, senão Windows-1252; `,` ou `;`; timeout e 3 tentativas |
| Primeiro recurso CSV da lista | Pode ser uma versão antiga | Escolhe o recurso com datastore ativo e mais recente |
| `to_parquet` do consolidado | Exige `pyarrow`; falha com colunas de tipos mistos (`cnes`, `fone`); mistura datasets sem a coluna `tipo_unidade` | Sem pandas/pyarrow: CSV UTF-8 + `resumo.json` |
| Linhas = unidades | O dataset tem **uma linha por unidade × serviço**; contar linhas superestima | Agrupa por CNES e mostra quantas unidades o VemSUS exibiria |

Onde isso entrou no produto:
1. **Backend Python** (`backend/app/ckan.py`): se o datastore falhar, o app consulta `package_show`, tenta o recurso atual e, por último,
   **baixa o arquivo CSV** (só aceita URL do mesmo host do portal). O diagnóstico registra o caminho em `fetched.via`.
2. **Modo Vercel** (`frontend/api/_lib/vemsus.js`): a mesma cadeia em JavaScript.
3. **Console:** `explorar_portal.py` (Python) e `pnpm check:data` (Node) mostram colunas, tipos, coordenadas e o resultado final.

## Limite desta verificação
Não consegui baixar as linhas reais do portal (meu ambiente não o alcança). Conferi esquema, IDs e a página do recurso; o
conteúdo (valores de `tipo_unidade`, qualidade dos endereços) só se confirma no primeiro sync real, pelo diagnóstico.
