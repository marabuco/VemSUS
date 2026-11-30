# Colocar o VemSUS no ar na Vercel (protótipo de teste)

A Vercel serve o site (`frontend/`) e roda a API como **funções** (`frontend/api/*.js`). Elas leem o dataset direto no portal
da Prefeitura e o CDN da Vercel guarda a resposta por 1 hora, então o portal quase não é consultado.

```
Navegador ──► CDN da Vercel (cache 1 h) ──► função /api/units ──► portal dados.recife.pe.gov.br
                                              datastore → (ID mudou?) recurso atual → arquivo CSV
```

> **Por que não o backend Python?** A Vercel não guarda arquivos entre execuções (o SQLite sumiria) nem roda tarefas em segundo
> plano (a sincronização diária). Para a Vercel o backend foi reescrito em JavaScript (`frontend/api/_lib/vemsus.js`), com a
> mesma lógica. Um teste de paridade (`pnpm test:api`) garante que ele devolve exatamente o que o Python devolve.
> O backend Python continua sendo o caminho para VPS/Docker (`docs/DOMINIO_E_PUBLICACAO.md`).

## O que eu consegui verificar e o que não
* Verificado aqui: 14 testes JS, 25 testes Python, `tsc`, build, e o site + API rodando juntos contra um **portal simulado**.
* **Não verificado:** a Vercel em si (não tenho conta/rede para isso) e o **portal real** (meu ambiente não o alcança).
  O passo 5 abaixo (`/api/diagnostico`) é justamente o teste que prova se as linhas reais chegam.

## Passo 0: testar no console, antes de publicar (3 minutos)
Precisa de Node 22 e pnpm (`npm i -g pnpm@10.34.3`).
```bash
cd frontend
pnpm install
pnpm test:api        # 14 testes, sem internet
pnpm check:data      # BUSCA AS LINHAS REAIS no portal e mostra um resumo
```
`pnpm check:data` imprime por onde os dados vieram (`datastore`, `datastore-atual` ou `csv`), quantas unidades, por tipo, quantas
sem coordenada, e colunas faltando. Se aparecer **OK**, as linhas reais chegaram. Se der **FALHOU**, o seu computador/rede não
alcança o portal: teste outra rede antes de continuar.

Para ver o site completo no seu computador, sem Vercel e sem Python:
```bash
pnpm dev:api         # terminal 1: API local em http://localhost:8000
pnpm dev             # terminal 2: site em http://localhost:8443
```

Quer explorar também os datasets de USF e Unidades Especializadas, ou descobrir outros do grupo "saúde"?
```bash
cd backend && pip install -r requirements.txt
python scripts/explorar_portal.py --descobrir
```

## Passo 1: subir o projeto para o GitHub
```bash
cd vemsus-app
git init -b main
git add .
git commit -m "VemSUS: protótipo"
# crie um repositório VAZIO em github.com/new (pode ser privado) e então:
git remote add origin https://github.com/SEU_USUARIO/vemsus.git
git push -u origin main
```
Confira que nenhum `.env` foi enviado (`git ls-files | grep -i "\.env"` deve mostrar só `.env.example`).

## Passo 2: importar na Vercel
1. Entre em **vercel.com** com a conta do GitHub e clique em **Add New… › Project**.
2. Escolha o repositório `vemsus` e clique em **Import**.
3. Em **Root Directory** clique em **Edit** e escolha **`frontend`**. (Este é o passo que mais gente esquece.)
4. **Framework Preset**: deve aparecer **Vite** sozinho. Build e Output já vêm do `vercel.json`.
5. **Environment Variables**: nenhuma é obrigatória. (Opcionais no fim deste documento.)
6. Clique em **Deploy** e aguarde 1 a 2 minutos.

## Passo 3: confirmar Node e região
* **Settings › General › Node.js Version**: `22.x` (o `package.json` já pede).
* **Settings › Functions › Function Region**: escolha **São Paulo (gru1)**. O padrão é Washington (`iad1`), e o portal é
  brasileiro: se ele limitar acessos de fora do Brasil, a região certa resolve. Depois de mudar, faça **Redeploy**.

## Passo 4: abrir o site
A Vercel mostra um endereço como `https://vemsus-xxxx.vercel.app`. Abra no computador **e no celular** (a localização do navegador
só funciona em HTTPS, que a Vercel já fornece).

## Passo 5: provar que as linhas reais chegaram
Abra `https://SEU-ENDERECO.vercel.app/api/diagnostico`. O que você quer ver:

| Campo | Esperado |
|---|---|
| `conseguiu_linhas_reais` | `true` |
| `obtido_por.via` | `datastore`, `datastore-atual` (o ID mudou) ou `csv` (o datastore não respondeu; é o que ocorreu no primeiro teste real, e funciona) |
| `colunas.faltando` | `[]` |
| `diagnostico.units` / `units_by_type` | dezenas ou centenas de unidades; confira se USF, UPA, Hospital etc. fazem sentido |
| `diagnostico.unmapped_type_values` | tipos que o app não reconheceu (viram "Centro de Saúde"); se tiver muitos, me envie |
| `diagnostico.coords_invalid` | unidades sem coordenada válida: **não aparecem** no site neste modo |
| `dados_antigos_servidos_por_falha` | `false` |

Também: `/api/meta` (data da consulta e contagens) e `/api/units?limit=3`.

**Se `units_by_type` mostrar poucas USF ou especializadas**, ligue os datasets complementares: em **Settings › Environment Variables**
crie `CKAN_EXTRA_RESOURCES` com `7ec4de7c-004c-4be1-88b1-80b70cf1250a:USF,a865a988-4b4f-47e8-8e9e-6eaa9ffe9bbf:Centro Especializado`,
faça **Redeploy** e confira que `units_only_in_extra` é maior que 0. Detalhes em `docs/FONTES_DE_DADOS.md`.

## Passo 6: atualizações e compartilhamento
* Todo `git push` na branch `main` publica de novo; cada Pull Request ganha um endereço de **Preview**.
* Previews podem pedir login na Vercel para abrir (Deployment Protection). Para mostrar o protótipo a outras pessoas, use o
  endereço de produção (`*.vercel.app`) ou ajuste em **Settings › Deployment Protection** (confira as opções atuais lá).
* Sem Git: `npm i -g vercel`, depois `cd frontend && vercel` (prévia) e `vercel --prod` (produção).

## Passo 7: domínio próprio (depois, se quiser)
**Settings › Domains › Add**, digite o domínio e crie no seu provedor de DNS os registros que a Vercel mostrar. O HTTPS é automático.

## Antes de divulgar de verdade
1. O site sai com `noindex` (não aparece no Google). Troque `robots.index` para `true` em `frontend/.figma/make/site.json`.
2. O plano **Hobby é gratuito, mas só para uso pessoal e não comercial** (regra de uso justo da Vercel). Para um projeto
   institucional ou comercial, use o plano Pro ou o caminho Docker em outra hospedagem.
3. Releia `docs/FONTES_DE_DADOS.md`: a base é semestral e o site precisa dizer isso (já diz).

## Limites do modo Vercel (comparado ao backend Python/Docker)
* **Sem geocodificação por endereço:** unidade sem coordenada válida na base oficial **não aparece** (a contagem está em
  `/api/meta` → `unitsWithoutLocation`). O backend Python tenta estimar pelo endereço e marca como "aproximada".
* Sem limite de requisições próprio: o cache do CDN protege o portal; se precisar, ative o Vercel Firewall.
* Sem `/api/admin/*`: não há banco para sincronizar. A cada hora o cache é renovado sozinho; se o portal cair, o site serve a
  última cópia boa daquela instância.
* A busca (`q`, filtros) acontece no navegador; a API ignora esses parâmetros.

## Problemas comuns
| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Site abre mas mostra "Não foi possível carregar as unidades" | A função devolveu 502 | Abra `/api/diagnostico` e leia o campo `detail` |
| `detail`: "fetch failed" / "aborted" / timeout | A Vercel não alcançou o portal | Passo 3: região **gru1**; teste `pnpm check:data` em casa; se só falha na Vercel, use o caminho Docker (VPS) |
| `detail`: "Acesso negado (HTTP 403)" | O portal bloqueou a origem | Crie `CKAN_API_TOKEN` (token do portal) em Environment Variables; se persistir, caminho Docker |
| `detail`: "Recurso não encontrado (HTTP 404)" e nada mais funciona | O dataset mudou de endereço | Defina `CKAN_DATASET_SLUG` com o novo slug (está na URL do dataset) |
| Build falha com "Variáveis com cara de segredo" | Uma variável `VITE_…TOKEN` foi criada | Apague-a: tudo com `VITE_` vira público no navegador |
| Erro 404 em `/api/...` | Root Directory não é `frontend` | Passo 2, item 3; depois **Redeploy** |
| Mudei variáveis e nada mudou | Variáveis só valem em novos deploys | **Deployments › … › Redeploy** |
| O mapa mostra quadrados "403 Access blocked" | O OpenStreetMap bloqueia tiles sem Referer; o site envia `no-referrer` | Já corrigido no `MapView` (`referrerPolicy="origin"`). Se persistir, abra o DevTools › Network, clique num tile e confira se existe o cabeçalho `Referer`. O OSM é para uso leve: para muito tráfego, use um provedor de tiles próprio |
| Quase todas as unidades aparecem como "Centro de Saúde" | Categorias do portal sem tipo próprio (camisinha, testagem...) | Veja `docs/FONTES_DE_DADOS.md` (tabela de categorias) e `unmapped_type_samples` em `/api/diagnostico` |

## Variáveis de ambiente (todas opcionais; sem `VITE_`)
| Nome | Padrão | Uso |
|---|---|---|
| `CKAN_BASE_URL` | `https://dados.recife.pe.gov.br` | Outro portal CKAN |
| `CKAN_RESOURCE_ID` | `c960077b-640c-4cbc-9fac-01be82bf54d9` | Recurso (datastore) do dataset principal |
| `CKAN_DATASET_SLUG` | `rede-de-atencao-a-saude-no-recife` | Usado para achar o recurso atual se o ID mudar |
| `CKAN_API_TOKEN` | vazio | Token do portal, só se ele passar a exigir |
| `CKAN_EXTRA_RESOURCES` | vazio | `id:Tipo,id:Tipo` dos datasets USF / Especializadas |
| `EXCLUDE_TYPE_PATTERNS` | `academia da cidade,conselhos de saude` | Categorias a ignorar (texto do `tipo_unidade`, sem acento, separadas por vírgula). Para esconder também os pontos de camisinha e testagem: `academia da cidade,conselhos de saude,aqui tem camisinha,15.2\|testagem` |
