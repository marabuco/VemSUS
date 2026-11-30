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

## O que o portal real devolveu (primeiro diagnóstico na Vercel, 29/11/2026)
`/api/diagnostico` confirmou que **as linhas reais chegam**: 1.051 linhas → 333 unidades, 17 colunas esperadas, nenhuma faltando,
0 unidades sem coordenada válida. Os dados vieram por `csv` (o `datastore_search` não respondeu a partir da Vercel; o caminho do
arquivo existe justamente para isso e funcionou).

**O achado que mudou a classificação:** `tipo_unidade` vem como `código|nome` ("2.1|Unidades Básicas de Saúde") e **247 das 333
unidades (74%) caíam no rótulo genérico "Centro de Saúde"**. Corrigido o que era inequívoco (plurais como "Hospitais" e "Unidades
Básicas", tipo decidido por todas as linhas da unidade, e centros de referência, reabilitação, NDI, SADT e CTA como "Centro
Especializado"), o restante é decisão de produto:

| Categoria real do portal | Unidades | Hoje | Decisão |
|---|---|---|---|
| `13.1\|Conselhos de Saúde` | 9 | **Fora por padrão** (são órgãos de participação, não lugar de atendimento) | Para mostrar: `EXCLUDE_TYPE_PATTERNS=academia da cidade` |
| `15.1\|Aqui Tem Camisinha` | 148 | "Centro de Saúde" genérico | **Pede decisão** (abaixo) |
| `15.2\|Testagem` | 34 | "Centro de Saúde" genérico | **Pede decisão** (abaixo) |
| `5.5\|Unidades de Vacinação - Influenza` | 15 | Genérico, com o serviço Vacinação | Aceitável |
| `3\|Farmácias da Família`, `4.3\|Serviço Odontológico de Urgência`, `2.3\|Consultório na Rua`, `2.4\|Programa Mãe Coruja`, `2.5\|Unidades de Cuidados Integrais`, `16\|Insuficiência Respiratória`, `12\|Vigilância Zoonoses`, `13.2\|Centro de Orientação ao Viajante`, `6.3.3\|Centro de Atendimento a mulher vítima de violência`, `6.4\|Ambulatórios` | 1 a 3 cada | Genérico (alguns ganham serviço pelo nome da categoria) | Aceitável |

Os 182 pontos de camisinha e testagem são **55% das unidades** e não são "centros de saúde". Opções:
1. **Esconder por enquanto (rápido, sem código):** na Vercel, `EXCLUDE_TYPE_PATTERNS=academia da cidade,conselhos de saude,aqui tem camisinha,15.2|testagem`
   (use o `15.2|` na testagem: só `testagem` esconderia também o CTA, que é unidade de verdade). No backend Python é a mesma variável.
2. **Criar um tipo próprio** ("Ponto de atendimento") e uma tag de serviço (Preservativos e testagem de IST): mantém a informação
   útil, mas mexe em frontend, API, banco e testes. É o caminho certo se esses pontos forem um objetivo do produto.
3. **Deixar como está:** não recomendo, porque a lista fica dominada por pontos rotulados como "Centro de Saúde".

Antes de decidir, veja **que lugares são** esses pontos: `/api/diagnostico` agora traz `unmapped_type_samples` (até 3 nomes por
categoria não reconhecida).

`coords_fixed` agora conta só correção de verdade (sinal ou latitude/longitude trocadas). Antes marcava 333 de 333 porque
comparava o texto com o número arredondado.

## Limite desta verificação
Os valores de `tipo_unidade` acima vêm do diagnóstico real do portal, mas as **linhas em si** (nomes, endereços) eu só conheço pelos
números do diagnóstico. A qualidade dos endereços e o que cada categoria contém só se confirma olhando os nomes de amostra.
