# Falhas do protótipo e como foram corrigidas

| # | Falha no protótipo | Risco | Correção |
|---|---|---|---|
| 1 | Token da Prefeitura lido de `import.meta.env.VITE_RECIFE_API_TOKEN` | Variáveis `VITE_*` vão **dentro do JavaScript público**: qualquer pessoa extrai o token | Só o backend usa o token (`CKAN_API_TOKEN`, no `.env` do servidor). **Se o token já foi publicado/compartilhado, gere outro no portal.** |
| 2 | `MOCK_MODE = true` fixo + `catch {}` que cai silenciosamente nos dados fictícios | Em saúde, mostrar endereço/telefone inventado como real leva a pessoa ao lugar errado | Dados reais por padrão; se a API falhar, o app mostra um erro claro. Mock só com `VITE_ALLOW_MOCK=true` (dev) |
| 3 | Unidade sem coordenada recebia `-8.0580, -34.8958` (coordenada inventada) e `Number(x \|\| …)` tratava 0 como vazio | Marcador no lugar errado; distância e ranking falsos | `geo.py`: valida a caixa do Recife, corrige vírgula decimal, sinal perdido e lat/lng invertidas; sem coordenada válida tenta Nominatim/OSM (marcado `geoSource: "geocoded"`); se nada serve, a unidade **não** vai ao mapa — nunca inventa |
| 4 | Nomes de campos chutados (`nome`, `ds_estabelecimento`, `tp_unidade`…) | Normalização falhava em silêncio | Esquema real do dataset: `tipo_unidade, nome_oficial, cnes, tipo_servico, endereço, bairro, fone, especialidade, como_usar, horario, latitude, longitude` |
| 5 | `limit=500` sem paginação; cada linha virava uma unidade | Dados cortados; a mesma unidade repetida uma vez por serviço | Paginação completa (`offset`) e agrupamento por CNES, unindo serviços e horários |
| 6 | `id: String(raw.id \|\| Math.random())` | IDs mudam a cada carga: unidade selecionada se perde, links não funcionam | ID estável `cnes-<n>` (ou hash de nome+endereço) |
| 7 | `detectUnitType` com `includes('upa')` | "ocupacional", "equipamento"… viravam UPA; tipo desconhecido virava "Centro de Saúde" sem aviso | Regex com palavra inteira; tipos não reconhecidos entram no diagnóstico (`/api/admin/diagnostico`) |
| 8 | `parseServices` devolvia `['Atenção Básica']` quando não achava nada | Prometia serviço que a unidade pode não oferecer | Sem serviço padrão. Só o inerente ao tipo (USF/UBS → Atenção Básica, UPA → Urgência, CAPS → Saúde Mental…), documentado em `normalize.py` |
| 9 | `scoreUnit` com termo vazio: `includes('')` é sempre `true` → +30 para todas | Ranking sem sentido na listagem sem busca | Termo vazio não pontua |
| 10 | Busca sem normalizar acentos, só frase inteira (`'vacinacao'` ≠ `'vacinação'`; "vacina criança" não achava nada) | Quem digita sem acento não encontra | Normalização sem acento + busca por palavras + sinônimos (`synonyms.py`, portado do `SERVICE_MAP`) |
| 11 | `sort` recalculando o score a cada comparação | Lento com milhares de unidades | Score calculado uma vez por unidade |
| 12 | Chave `'curativo'` duplicada no `SERVICE_MAP` | Erro de TypeScript estrito (TS1117) | Removida |
| 13 | Nenhuma resiliência a falha do portal | App fora do ar se o portal cair | Snapshot em SQLite: o último dado bom continua servido; sincronização diária; retentativas |
| 14 | Localização do usuário sem cuidado de privacidade | Brief promete "sem coleta de dados pessoais" | `Cache-Control: no-store`, sem access log (uvicorn/Caddy), validação de lat/lng, nada de IP gravado, CORS restrito, rate-limit em memória |
| 15 | Atribuição da fonte ausente | A licença **ODbL** exige citar a fonte | `/api/meta` entrega fonte, licença e data da última sincronização para o rodapé/"Sobre" |

## Revisão de pré-lançamento (segunda passada)
| # | Falha encontrada | Risco | Correção |
|---|---|---|---|
| 16 | `docker-compose` lia `backend/.env`, cujo `TRUST_PROXY=false` **sobrescrevia** o `true` do Dockerfile | Atrás do Caddy, todos os visitantes pareciam ter o mesmo IP e dividiam **um único** limite de 120 req/min: com poucos usuários simultâneos o site começaria a responder 429 | `environment: TRUST_PROXY: "true"` no compose (vence o `env_file`) |
| 17 | Busca: a palavra "saúde" casava com quase toda unidade | "saúde mental" listava também centro odontológico; "saúde da criança" listava CAPS | `saude` virou stopword (backend e `api.ts`); consulta de 1 letra não filtra mais; testes de regressão |
| 18 | `status: "active"` fixo em toda unidade | A tela podia sugerir "funcionando agora" sem a base informar isso | API devolve `status: "unknown"` (tipo já previsto em `types.ts`) |
| 19 | Sem `.dockerignore` | `backend/.env` (tokens) entraria na imagem Docker | `.dockerignore` exclui `.env`, `node_modules`, testes, `.git` |
| 20 | `ADMIN_TOKEN` de exemplo (`troque-por-um-segredo-longo`) funcionava se ninguém trocasse | Endpoint de sincronização aberto com senha pública | Tokens com menos de 16 caracteres ou começando por `troque-` são recusados |
| 21 | Dependências sem versão fixa; `pytest` na imagem de produção | Um deploy futuro pode quebrar sem mudança sua | `requirements.txt` fixo (versões testadas) + `requirements-dev.txt` |
| 22 | Dicionário do rate-limit nunca liberava IPs antigos | Crescimento lento de memória | Varredura periódica de IPs inativos |
| 23 | Porta fixa 8000, sem healthcheck, `DOMAIN` vazio quebrava o Caddy sem explicar | Falha em Render/Railway; subida sem aviso | `$PORT` respeitado, `HEALTHCHECK`, `DOMAIN` obrigatório com mensagem, Caddy só sobe com o app saudável |
| 24 | Sem `X-Frame-Options`/`frame-ancestors`; assets sem cache | Site embutível em página de terceiros; 1º carregamento lento em 3G | `frame-ancestors 'none'`; `/assets/*` com cache longo, `index.html` sempre revalidado |

## Integração com o projeto Figma Make completo (terceira passada)
| # | Falha encontrada | Risco | Correção |
|---|---|---|---|
| 25 | Rodapé da home mostrava `new Date()` como "Última atualização" | Informação falsa sobre a idade dos dados de saúde | Mostra "Base consultada em" com a data real do sync (`/api/meta`) |
| 26 | Erro de carga era guardado no estado mas **nunca exibido** | Falha silenciosa: tela vazia sem explicação | Aviso `role="alert"` com "Tentar novamente" e lembrete do 192 |
| 27 | Qualquer falha de API caía em unidades **fictícias** (mock) | Endereços inventados apresentados como oficiais | Mock removido do app e do bundle (`mock.ts` virou `synonyms.ts`); selo "modo demonstração" removido |
| 28 | Google Fonts e ícones do unpkg carregados de terceiros | Cada visitante expunha o IP ao Google/unpkg; contradizia "sem coleta de dados" | Fontes embutidas (`@fontsource`); ícones mortos removidos; a página de privacidade cita o OpenStreetMap |
| 29 | Rodapé linkava `.zip`/`.docx`/PNG/SVG inexistentes ou internos | Links quebrados (404) e documentação interna pública | Links removidos; arquivos movidos para `docs/design/` (fora do site) |
| 30 | `site.json` padrão: `lang="en"`, título "VemSus", descrição genérica em inglês | Leitores de tela e buscadores tratando o site como inglês | pt-BR, título e descrição reais, link "Pular para o conteúdo", favicon |
| 31 | `localStorage` sem proteção; `alert()` para falha de GPS; `useRef` incompatível com os tipos do React 19 | Tela branca em navegação privada; aviso bloqueante e pouco acessível | `try/catch`, aviso inline `role="status"`, tipos corrigidos (`tsc` limpo) |
| 32 | Localização aproximada (geocodificada) não era sinalizada | Usuário confiaria num ponto estimado | Aviso no detalhe e `~` na distância |
| 33 | Busca e distância dependiam de enviar a posição ao servidor | Privacidade | A UI carrega a lista uma vez e calcula tudo no aparelho; a posição nunca vai na URL (testado) |
| 34 | `resource_id` do metadado oficial (`d05f6ffa…`) diferente do atual (`c960077b…`) | Se o ID mudar de novo, o app serviria dados velhos para sempre | HTTP 404 aciona `package_show` e adota o CSV atual; registrado no diagnóstico |
| 35 | Dependências `docx`/`sharp`; `NavigationMap.tsx`, `reference.png` e docx de 1,8 MB sem uso | Peso e superfície de ataque sem uso | Removidos; `pnpm install --frozen-lockfile` validado |

## Busca de dados reais e modo Vercel (quarta passada)
| # | Falha encontrada | Risco | Correção |
|---|---|---|---|
| 36 | Só havia um caminho para os dados (datastore) | Datastore inativo ou incompleto = site parado ou com dados velhos | Cadeia: datastore, recurso atual (se o ID mudou), arquivo CSV (Python e JS) |
| 37 | CSV de planilha brasileira (Windows-1252, `;`) quebraria acentos ou colunas | Nomes de unidade e endereços corrompidos | Decodificação UTF-8/Windows-1252 e delimitador detectado; testado nos dois backends |
| 38 | A URL do arquivo vem de uma resposta da API | O servidor poderia ser levado a requisitar hosts arbitrários (SSRF) | Só baixa arquivos do mesmo host do portal configurado |
| 39 | Backend Python não roda na Vercel (sem disco, sem tarefa agendada) | Impossível testar o protótipo em hospedagem gratuita | API em funções JS (`frontend/api`) com cache de CDN e "última cópia boa" se o portal cair |
| 40 | Duas implementações podem divergir | Site mostraria unidades diferentes conforme a hospedagem | `tests/golden.json` gerado pelo Python (29 linhas de borda) e conferido campo a campo pelo JS |
| 41 | Não havia como saber, antes de publicar, se as linhas reais chegam | Descobrir só com o site no ar | `pnpm check:data`, `explorar_portal.py` e `/api/diagnostico` |

## Primeiro diagnóstico real e o mapa (quinta passada)
| # | Falha encontrada | Risco | Correção |
|---|---|---|---|
| 42 | O mapa mostrava só tiles "403 Access blocked" | O mapa integrado não funcionava: o site envia `Referrer-Policy: no-referrer` e o OpenStreetMap **bloqueia** tiles sem Referer | `referrerPolicy="origin"` só nas imagens do mapa (envia apenas `https://dominio/`); URL de tiles sem subdomínio `{s}` |
| 43 | 247 de 333 unidades (74%) rotuladas "Centro de Saúde" | Rótulo falso: pontos de camisinha, testagem, vacinação etc. apareciam como centros de saúde | Plurais ("Hospitais", "Unidades Básicas"), tipo decidido por **todas** as linhas, centros de referência/reabilitação/NDI/SADT/CTA como "Centro Especializado"; testes com os valores reais |
| 44 | `coords_fixed` = 333 de 333 | O diagnóstico escondia as correções reais de coordenada | Conta só correção de sinal ou de ordem (lat/lng trocadas) |
| 45 | "Conselhos de Saúde" apareciam como unidade de atendimento | Órgãos de participação listados como lugar para buscar cuidado | Excluídos por padrão (configurável com `EXCLUDE_TYPE_PATTERNS`) |
| 46 | O diagnóstico listava categorias não reconhecidas sem dizer que lugares eram | Decidir o que fazer com 182 pontos sem ver os nomes | `unmapped_type_samples`: até 3 nomes por categoria |
| 47 | O nome da categoria ("Unidades de Vacinação", "Farmácias da Família") não alimentava os serviços | Unidades sem a tag de serviço óbvia | O texto de `tipo_unidade` entra na detecção de serviços |

## Verificado nesta revisão
* O dataset existe no portal (CKAN 2.11, licença ODbL) e o `resource_id` do código é o correto.
* As **17 colunas** do dicionário de dados do portal batem com as que `normalize.py` lê (`tipo_unidade, nome_oficial, rpa, distrito_sanitario, microregiao, cnes, cod_nat, tipo_servico, endereço, bairro, fone, especialidade, como_usar, horario, ordem, latitude, longitude`).
* O portal indica a última atualização do dataset em **4 de março de 2026**: mostre a data no rodapé (`/api/meta`) para o usuário saber a idade da informação.

## O que ainda depende de você / não pude verificar
* O sandbox onde construí **não alcança** `dados.recife.pe.gov.br`; os testes usam um CKAN simulado no formato real. **No primeiro `sync` real**, abra `/api/admin/diagnostico` e confira `unmapped_type_values` e `coords_invalid` — é ali que se ajustam as regras de `normalize.py`.
* Não recebi os componentes React: falta ligar `searchUnits`/`fetchMeta` nas telas, mostrar o aviso **"localização aproximada"** quando `geoSource === 'geocoded'` e o crédito da fonte no rodapé.
* O mapa Leaflet usa tiles públicos do OpenStreetMap. A política deles não permite uso pesado em produção: com tráfego real, use um provedor de tiles (com chave) ou hospede o seu.
* `status` das unidades vem como `active`: o dataset não informa se a unidade está funcionando hoje. A tela deve manter o "Antes de ir — orientações oficiais".
