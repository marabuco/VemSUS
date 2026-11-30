# Modelo de dados — VemSUS (SQLite)

[← Voltar ao README do banco](README.md)

Arquivo: [`database/vemsus_schema_sqlite.sql`](vemsus_schema_sqlite.sql). Versão SQLite do modelo v2, compatível com o backend ([`backend/app/db.py`](../backend/app/db.py)). A versão PostgreSQL (opcional) é [`vemsus_schema_postgres.sql`](vemsus_schema_postgres.sql), com o mesmo modelo; o diagrama vale para as duas.

```mermaid
erDiagram
    tipo_unidade ||--o{ units : "classifica"
    servico ||--o{ sinonimo_busca : "palavras de busca"
    sync_log ||--o{ ckan_registro_bruto : "linhas da carga"
    emergencia_contato ||--o{ emergencia_situacao : "quando ligar"
    fonte_dados {
        text codigo PK "official"
        text descricao
        text url
        text licenca
    }
    units {
        text id PK "cnes-2400001 ou hash"
        text cnes
        text name
        text type FK
        text address
        text neighborhood
        text phone
        text schedule
        real lat
        real lng
        text geo_source "official, geocoded ou missing"
        text services "lista JSON de servicos"
        text before_visit
        text updated_at
    }
    geocode_cache {
        text key PK
        real lat
        real lng
        real fetched_at
    }
    sync_log {
        integer id PK
        text started_at
        text finished_at
        integer ok
        integer units_saved
        integer without_geo
        text error
        text diagnostics "JSON"
    }
```

`fonte_dados` é só referência (registra a origem e a licença): `units` não tem coluna ligada a ela, porque toda unidade vem da mesma fonte.

As tabelas `units`, `geocode_cache` e `sync_log` são as usadas pelo backend. A relação entre unidade e serviço fica na lista JSON `units.services`, e a view `v_unidade_servico` a desdobra em linhas.

## De onde vem cada coluna (dataset CKAN → banco)

| CKAN | Banco (`units`) | Regra |
|---|---|---|
| `cnes` | `cnes`, `id` | Agrupa as linhas (uma por serviço) em uma unidade; sem CNES usa hash de nome+endereço |
| `nome_oficial` | `name` | |
| `tipo_unidade` (+ nome) | `type` | Regex com palavra inteira; "Academia da Cidade" é descartada |
| `tipo_servico`, `especialidade` | `services` | Palavras-chave → 18 tags. Sem tag padrão; só o serviço inerente ao tipo: USF/UBS → Atenção Básica; UPA/SAMU → Urgência; CAPS → Saúde Mental; Policlínica/Centro Especializado → Especialidades |
| `endereço` | `address` | Vazio → "Informação não disponível na base oficial." |
| `bairro` | `neighborhood` | |
| `fone`, `horario`, `como_usar` | `phone`, `schedule`, `before_visit` | Horários distintos unidos por " · " |
| `latitude`, `longitude` | `lat`, `lng`, `geo_source` | Vírgula decimal, sinal perdido e inversão corrigidos; fora do Recife → Nominatim → senão `missing` |
| *(fora do dataset)* | `status` na API e em `v_unidade` | Sempre `unknown`: a base oficial não informa se a unidade está funcionando hoje |

## Garantias que o banco impõe

* Coordenada fora do Recife é rejeitada (`CHECK` em `lat` e `lng`).
* `geo_source = 'missing'` ⇔ sem coordenada: nunca existe posição "inventada".
* `services` só aceita lista JSON válida.
* O script é idempotente e as tabelas do backend mantêm as mesmas colunas, na mesma ordem.
* No SQLite a chave estrangeira de `units.type` não é aplicada pelo backend (sem `PRAGMA foreign_keys`); **no PostgreSQL ela é sempre aplicada**.

## O que o backend grava em `sync_log.diagnostics` (JSON)

| Chave | Significado |
|---|---|
| `rows`, `units`, `without_geo`, `geocoded` | Linhas lidas, unidades geradas, sem coordenada, estimadas pelo endereço |
| `units_by_type` | Unidades por tipo: confira após a 1ª sincronização se USF, UPA, Hospital etc. fazem sentido |
| `unmapped_type_values` | Valores de `tipo_unidade` não reconhecidos (viram "Centro de Saúde") |
| `coords_fixed`, `coords_invalid` | Coordenadas corrigidas (vírgula, sinal, inversão) e inválidas |
| `fetched` / `resource_id_used` | Por onde os dados vieram: `datastore`, `datastore-atual` (o `resource_id` mudou) ou `csv` (arquivo) |
| `units_only_in_extra`, `extra_resources_failed` | Datasets complementares (`CKAN_EXTRA_RESOURCES`): unidades que só existem neles e os que falharam |

## Quem usa este banco

* **Backend Python** (`backend/`, Docker/VPS): lê e grava aqui, em SQLite (padrão) ou PostgreSQL (`DATABASE_URL`, veja [`docs/POSTGRES.md`](../docs/POSTGRES.md)). A classe é a mesma interface nos dois (`open_database`).
* **Modo Vercel** (`frontend/api/`): **não usa este banco** (a Vercel não guarda arquivos). Lê o CKAN direto, mantém cache em memória e no CDN e **não geocodifica**: unidade sem coordenada válida não aparece. A lógica de normalização é a mesma e é conferida por testes de paridade.
* `backend/tests/test_database_schema.py` aplica este script e confere colunas, restrições, tipos, serviços e sinônimos contra o código: se alguém mudar um lado e esquecer o outro, o CI falha.

## Observações

* A busca com ranking e a distância ficam em [`backend/app/search.py`](../backend/app/search.py). O SQLite não tem `unaccent` nem funções de usuário em SQL.
* As tabelas de conteúdo (`emergencia_*`, `pagina_institucional`, `texto_interface`), `ckan_registro_bruto` e `evento_busca` estão no modelo, mas o backend atual ainda não as lê nem grava.
