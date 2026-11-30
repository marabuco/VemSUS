-- =====================================================================
-- VemSUS — Modelo de dados (PostgreSQL)
-- Versão PostgreSQL de database/vemsus_schema_sqlite.sql (mesmos nomes, mesmas regras).
-- Fonte dos dados: CKAN dados.recife.pe.gov.br, resource c960077b-640c-4cbc-9fac-01be82bf54d9
--   "Rede de atenção à saúde no Recife" (ODbL) — uma linha por unidade x serviço. O resource_id já mudou 1x: o backend acha o atual.
--
-- Princípios do produto: sem login, sem cadastro, sem dado pessoal.
--
-- Uso:  psql "$DATABASE_URL" -f database/vemsus_schema_postgres.sql
-- O script é idempotente. Requer PostgreSQL 13+ (testado no 16). Não usa extensões.
-- Diferenças em relação ao SQLite: o Postgres SEMPRE aplica chaves estrangeiras; booleanos são boolean;
-- datas são timestamptz; services é jsonb; contadores usam count(*) FILTER.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. DOMÍNIOS (lookups)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fonte_dados (
    codigo     text PRIMARY KEY,                 -- 'official'
    descricao  text NOT NULL,
    url        text,
    licenca    text
);

CREATE TABLE IF NOT EXISTS tipo_unidade (
    codigo         text PRIMARY KEY,             -- igual ao UnitType do app
    nome_completo  text NOT NULL,
    porta_entrada  boolean NOT NULL DEFAULT false,
    cor_marcador   text NOT NULL CHECK (cor_marcador IN ('verde','vermelho')),
    ordem          integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS servico (             -- ServiceTag do app
    codigo            text PRIMARY KEY,          -- slug: 'saude-bucal'
    nome              text NOT NULL UNIQUE,      -- rótulo exibido: 'Saúde Bucal'
    emoji             text,
    categoria_rapida  boolean NOT NULL DEFAULT false,   -- card da tela inicial
    filtro_infantil   boolean NOT NULL DEFAULT false,   -- priorizado no Modo Infantil
    ordem             integer NOT NULL DEFAULT 0
);

-- Dicionário popular -> serviço (backend/app/synonyms.py). Termos sem acento e em minúsculas.
CREATE TABLE IF NOT EXISTS sinonimo_busca (
    termo           text NOT NULL CHECK (termo = lower(btrim(termo))),
    servico_codigo  text NOT NULL REFERENCES servico(codigo) ON DELETE CASCADE,
    PRIMARY KEY (termo, servico_codigo)
);

-- ---------------------------------------------------------------------
-- 2. UNIDADES, CACHE E LOG — tabelas usadas pelo backend (mesmas colunas e ordem de backend/app/db.py)
--    Restrições (CHECK/REFERENCES) não alteram colunas; só garantem a consistência.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS units (
  id text PRIMARY KEY,                           -- 'cnes-2400001' ou hash de nome+endereço (estável entre cargas)
  cnes text,
  name text NOT NULL,
  type text NOT NULL REFERENCES tipo_unidade(codigo),
  address text NOT NULL,                         -- vazio na origem -> 'Informação não disponível na base oficial.'
  neighborhood text,
  phone text,
  schedule text,                                 -- horários distintos unidos por ' · '
  lat double precision,
  lng double precision,
  geo_source text NOT NULL,                      -- official | geocoded (aproximada) | missing
  services jsonb NOT NULL,                       -- lista JSON de nomes de serviço (ServiceTag)
  before_visit text,                             -- coluna "como_usar" do portal (orientações oficiais)
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Nunca se inventa coordenada: 'missing' <=> sem lat/lng; a unidade não é exposta no mapa.
  CHECK (geo_source IN ('official','geocoded','missing')),
  CHECK ((geo_source = 'missing' AND lat IS NULL AND lng IS NULL)
      OR (geo_source <> 'missing' AND lat IS NOT NULL AND lng IS NOT NULL)),
  -- Caixa do Recife + margem (igual a geo_min/max_* em backend/app/config.py; ajuste os dois juntos)
  CHECK (lat IS NULL OR lat BETWEEN -8.25 AND -7.85),
  CHECK (lng IS NULL OR lng BETWEEN -35.10 AND -34.80),
  CHECK (jsonb_typeof(services) = 'array')
);
CREATE INDEX IF NOT EXISTS idx_units_type ON units(type);
CREATE INDEX IF NOT EXISTS idx_units_cnes ON units(cnes);

-- Cache do Nominatim. lat/lng NULL = "não encontrado" (falha conhecida, retentada depois).
CREATE TABLE IF NOT EXISTS geocode_cache (
  key text PRIMARY KEY,                          -- 'endereço|bairro' em minúsculas
  lat double precision,
  lng double precision,
  fetched_at double precision NOT NULL,          -- epoch (segundos)
  CHECK ((lat IS NULL) = (lng IS NULL))
);

-- Histórico de cada sincronização com o portal (usado por /api/meta e /api/admin/diagnostico).
CREATE TABLE IF NOT EXISTS sync_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  ok boolean,
  units_saved integer,
  without_geo integer,
  error text,
  diagnostics jsonb                              -- tipos não reconhecidos, coordenadas, units_by_type, fetched (datastore|datastore-atual|csv)
);

-- ---------------------------------------------------------------------
-- 3. TABELAS DO MODELO v2 AINDA NÃO USADAS PELO BACKEND
-- ---------------------------------------------------------------------
-- Staging: linhas EXATAS do CKAN da última sincronização (truncar a cada rodada).
-- Latitude/longitude ficam como texto: o portal traz "-8,0476", sinais trocados etc.
CREATE TABLE IF NOT EXISTS ckan_registro_bruto (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sync_id            bigint NOT NULL REFERENCES sync_log(id) ON DELETE CASCADE,
    ckan_id            integer,                   -- _id do datastore
    tipo_unidade       text,
    nome_oficial       text,
    rpa                double precision,
    distrito_sanitario double precision,
    microregiao        double precision,
    cnes               text,
    cod_nat            text,
    tipo_servico       text,
    endereco           text,                      -- coluna "endereço" no portal
    bairro             text,
    fone               text,
    especialidade      text,
    como_usar          text,
    horario            text,
    ordem              text,
    latitude_txt       text,
    longitude_txt      text
);
CREATE INDEX IF NOT EXISTS idx_bruto_cnes ON ckan_registro_bruto(cnes);

-- Conteúdo (SAMU 192, Sobre/Privacidade, textos)
CREATE TABLE IF NOT EXISTS emergencia_contato (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome       text NOT NULL,
    numero     text NOT NULL,                     -- '192' (link tel:)
    descricao  text,
    ativo      boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS emergencia_situacao (  -- acordeão "Quando ligar?"
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    contato_id  bigint NOT NULL REFERENCES emergencia_contato(id) ON DELETE CASCADE,
    titulo      text NOT NULL,
    descricao   text,
    ordem       integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pagina_institucional (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug           text NOT NULL UNIQUE CHECK (slug IN ('about','privacy','how-it-works')),
    titulo         text NOT NULL,
    conteudo_md    text NOT NULL,
    atualizado_em  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS texto_interface (
    chave           text PRIMARY KEY,
    texto           text NOT NULL,
    texto_infantil  text                           -- linguagem simplificada (Modo Infantil)
);

-- Métrica anônima (OPCIONAL) — sem IP, sem localização, sem identificador.
CREATE TABLE IF NOT EXISTS evento_busca (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ocorrido_em      timestamptz NOT NULL DEFAULT now(),
    termo            text CHECK (char_length(termo) <= 100),
    servico_codigo   text REFERENCES servico(codigo),
    tipo_codigo      text REFERENCES tipo_unidade(codigo),
    modo_infantil    boolean NOT NULL DEFAULT false,      -- só a flag
    usou_localizacao boolean NOT NULL DEFAULT false,      -- nunca o valor
    qtd_resultados   integer
);

-- ---------------------------------------------------------------------
-- 4. VIEWS
-- ---------------------------------------------------------------------
DROP VIEW IF EXISTS v_unidade_servico;
DROP VIEW IF EXISTS v_unidade;
DROP VIEW IF EXISTS v_meta;
DROP VIEW IF EXISTS v_qualidade;

-- Relação unidade x serviço "desdobrada" a partir da lista JSON de units.services
CREATE VIEW v_unidade_servico AS
SELECT u.id AS unidade_id, s.codigo AS servico_codigo, j.nome AS servico_nome
FROM units u
CROSS JOIN LATERAL jsonb_array_elements_text(u.services) AS j(nome)
LEFT JOIN servico s ON s.nome = j.nome;

-- Unidade no formato do HealthUnit/API (só as georreferenciadas); services segue como JSON
CREATE VIEW v_unidade AS
SELECT id, cnes, name, type, address, COALESCE(neighborhood, '') AS neighborhood,
       phone, schedule, lat, lng, services,
       before_visit AS "beforeVisit", 'unknown'::text AS status,
       'official'::text AS "dataSource", geo_source AS "geoSource"
FROM units
WHERE lat IS NOT NULL;

-- /api/meta
CREATE VIEW v_meta AS
SELECT
  (SELECT count(*) FROM units WHERE lat IS NOT NULL)            AS unidades_exibidas,
  (SELECT count(*) FROM units WHERE lat IS NULL)                AS unidades_sem_localizacao,
  (SELECT count(*) FROM units WHERE geo_source = 'geocoded')    AS localizacao_aproximada,
  (SELECT max(finished_at) FROM sync_log WHERE ok)              AS ultima_sincronizacao,
  'Prefeitura do Recife — Portal de Dados Abertos'::text        AS fonte,
  'ODbL — Open Data Commons Open Database License'::text        AS licenca;

-- Qualidade dos dados (conferir após cada sincronização)
CREATE VIEW v_qualidade AS
SELECT type AS tipo_codigo,
       count(*)                                                       AS unidades,
       count(*) FILTER (WHERE geo_source = 'official')                AS geo_oficial,
       count(*) FILTER (WHERE geo_source = 'geocoded')                AS geo_aproximada,
       count(*) FILTER (WHERE geo_source = 'missing')                 AS sem_geo,
       count(*) FILTER (WHERE phone IS NULL)                          AS sem_telefone,
       count(*) FILTER (WHERE schedule IS NULL)                       AS sem_horario,
       count(*) FILTER (WHERE address LIKE 'Informação não disponível%') AS sem_endereco
FROM units GROUP BY type;

-- =====================================================================
-- SEED — domínios e conteúdo (as unidades vêm da sincronização, não de seed)
-- ON CONFLICT DO NOTHING: pode rodar de novo sem duplicar.
-- =====================================================================
INSERT INTO fonte_dados (codigo, descricao, url, licenca) VALUES
 ('official', 'Prefeitura do Recife — Portal de Dados Abertos: Rede de atenção à saúde no Recife',
  'https://dados.recife.pe.gov.br/dataset/rede-de-atencao-a-saude-no-recife', 'ODbL')
ON CONFLICT DO NOTHING;
INSERT INTO tipo_unidade (codigo, nome_completo, porta_entrada, cor_marcador, ordem) VALUES
 ('USF',                  'Unidade de Saúde da Família',              true,  'verde',    1),
 ('UBS',                  'Unidade Básica de Saúde',                  true,  'verde',    2),
 ('Centro de Saúde',      'Centro de Saúde',                          true,  'verde',    3),
 ('Policlínica',          'Policlínica',                              true,  'verde',    4),
 ('CAPS',                 'Centro de Atenção Psicossocial',           true,  'verde',    5),
 ('UPA',                  'Unidade de Pronto Atendimento',            true,  'vermelho', 6),
 ('SAMU',                 'Serviço de Atendimento Móvel de Urgência', true,  'vermelho', 7),
 ('Maternidade',          'Maternidade',                              false, 'vermelho', 8),
 ('Hospital',             'Hospital',                                 false, 'vermelho', 9),
 ('Centro Especializado', 'Centro Especializado',                     false, 'verde',   10)
ON CONFLICT DO NOTHING;
INSERT INTO servico (codigo, nome, emoji, categoria_rapida, filtro_infantil, ordem) VALUES
 ('vacinacao',              'Vacinação',              '💉', true, true,  1),
 ('urgencia',               'Urgência',               '🚑', true, false, 2),
 ('atencao-basica',         'Atenção Básica',         '🩺', true, false, 3),
 ('saude-mental',           'Saúde Mental',           '🧠', true, false, 4),
 ('saude-bucal',            'Saúde Bucal',            '🦷', true, true,  5),
 ('saude-da-crianca',       'Saúde da Criança',       '👶', true, true,  6),
 ('saude-da-mulher',        'Saúde da Mulher',        '🤰', true, false, 7),
 ('saude-do-idoso',         'Saúde do Idoso',         NULL, false, false, 8),
 ('farmacia',               'Farmácia',               '💊', true, false, 9),
 ('exames',                 'Exames',                 '🧪', true, false, 10),
 ('curativos',              'Curativos',              NULL, false, false, 11),
 ('pre-natal',              'Pré-natal',              NULL, false, false, 12),
 ('planejamento-familiar',  'Planejamento Familiar',  NULL, false, false, 13),
 ('doencas-cronicas',       'Doenças Crônicas',       NULL, false, false, 14),
 ('reabilitacao',           'Reabilitação',           NULL, false, false, 15),
 ('especialidades',         'Especialidades',         '🏥', true, false, 16),
 ('puericultura',           'Puericultura',           NULL, false, true,  17),
 ('hipertensao-e-diabetes', 'Hipertensão e Diabetes', NULL, false, false, 18)
ON CONFLICT DO NOTHING;
INSERT INTO sinonimo_busca (termo, servico_codigo) VALUES
 ('vacinacao', 'vacinacao'),
 ('vacina', 'vacinacao'),
 ('urgencia', 'urgencia'),
 ('emergencia', 'urgencia'),
 ('pronto socorro', 'urgencia'),
 ('saude mental', 'saude-mental'),
 ('psicologo', 'saude-mental'),
 ('psiquiatra', 'saude-mental'),
 ('caps', 'saude-mental'),
 ('odontologico', 'saude-bucal'),
 ('dentista', 'saude-bucal'),
 ('saude bucal', 'saude-bucal'),
 ('pre-natal', 'pre-natal'),
 ('pre-natal', 'saude-da-mulher'),
 ('gestante', 'pre-natal'),
 ('gestante', 'saude-da-mulher'),
 ('curativo', 'curativos'),
 ('farmacia', 'farmacia'),
 ('remedio', 'farmacia'),
 ('medicamento', 'farmacia'),
 ('crianca', 'saude-da-crianca'),
 ('crianca', 'puericultura'),
 ('pediatrico', 'saude-da-crianca'),
 ('pediatria', 'saude-da-crianca'),
 ('consulta', 'atencao-basica'),
 ('exame', 'exames'),
 ('laboratorio', 'exames'),
 ('especialidade', 'especialidades'),
 ('atencao basica', 'atencao-basica'),
 ('hipertensao', 'hipertensao-e-diabetes'),
 ('hipertensao', 'doencas-cronicas'),
 ('diabetes', 'hipertensao-e-diabetes'),
 ('diabetes', 'doencas-cronicas'),
 ('idoso', 'saude-do-idoso'),
 ('planejamento familiar', 'planejamento-familiar'),
 ('reabilitacao', 'reabilitacao'),
 ('fisioterapia', 'reabilitacao')
ON CONFLICT DO NOTHING;
INSERT INTO emergencia_contato (nome, numero, descricao)
SELECT 'SAMU', '192', 'Serviço de Atendimento Móvel de Urgência. Não substitui consultas nem faz triagem médica.'
WHERE NOT EXISTS (SELECT 1 FROM emergencia_contato WHERE numero = '192');

INSERT INTO pagina_institucional (slug, titulo, conteudo_md) VALUES
 ('about',        'Sobre o VemSUS',  'Localizador de serviços do SUS no Recife. Iniciativa independente, não oficial. Dados da Prefeitura do Recife (ODbL).'),
 ('privacy',      'Privacidade',     'Sem cadastro, sem login. Não coletamos dados pessoais. A localização é usada só no seu aparelho para achar unidades próximas e não é enviada ao servidor.'),
 ('how-it-works', 'Como funciona',   'Informe o que precisa, veja unidades compatíveis na lista ou no mapa e abra o detalhe da unidade.')
ON CONFLICT DO NOTHING;
