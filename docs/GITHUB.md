# Subir no GitHub (`marabuco/VemSUS`), commits e versionamento

O repositório **já existe e não está vazio**: tem 7 commits em `main` (a primeira versão do backend, `deploy/`, `docs/`,
`frontend/`, `Dockerfile`, `README.md`, `.gitignore`) e uma pasta **`database/`** que não faz parte deste pacote.
Por isso o caminho é **clonar e atualizar por cima**. **Não use `git init` + `git push --force`**: isso apagaria o histórico.

> O repositório é **público**. Tudo o que for commitado fica visível, inclusive no histórico. Segredos (`.env`, tokens) nunca entram.

## 0. Preparação (uma vez)
```bash
git --version                                   # precisa ter o Git instalado
git config --global user.name  "Seu Nome"
git config --global user.email "seu-email-do-github@exemplo.com"
git config --global init.defaultBranch main
git config --global pull.ff only                # evita merges acidentais ao atualizar
```
**Login no GitHub.** O GitHub não aceita mais senha no `git push`. Escolha um:
* **GitHub CLI (mais fácil):** instale o `gh` (cli.github.com) e rode `gh auth login` (HTTPS, "Login with a web browser").
* **Windows/macOS com Git instalado:** na primeira vez, o Git abre uma janela do navegador para entrar (Git Credential Manager).
* **Token:** github.com › Settings › Developer settings › Personal access tokens › *Fine-grained* › só este repositório, permissão
  *Contents: Read and write*. Use o token no lugar da senha quando o `git push` pedir.

## 1. Clonar e conferir o que já existe
```bash
git clone https://github.com/marabuco/VemSUS.git
cd VemSUS
git log --oneline                # veja os 7 commits atuais
ls database                      # veja o que há nesta pasta: ela será preservada
```
**Cheque segredos no histórico** (o repositório é público):
```bash
git log --all --oneline -- '*.env' '.env'     # deve ficar vazio
git grep -nIE "CKAN_API_TOKEN=.{8,}|ADMIN_TOKEN=.{8,}" $(git rev-list --all) | head   # deve ficar vazio
```
Se aparecer algum token, **revogue-o no portal** antes de seguir (apagar o commit não "desvaza" um segredo).

## 2. Criar uma branch (não trabalhe direto na `main`)
```bash
git switch -c feat/integra-api-vercel
```

## 3. Trazer o projeto novo por cima (sem tocar em `database/`)
Descompacte `vemsus-app-final.zip` ao lado do clone (por exemplo em `../novo/vemsus-app`). Depois, dentro de `VemSUS/`:

**macOS / Linux / Git Bash:**
```bash
git rm -r -q backend deploy docs frontend Dockerfile README.md .gitignore   # remove só o que será substituído
cp -a ../novo/vemsus-app/. .                                                # copia tudo, inclusive arquivos ocultos
git reset -q                                                                # "despreparar" tudo: cada commit escolhe o que leva
```
**Windows PowerShell:**
```powershell
git rm -r -q backend deploy docs frontend Dockerfile README.md .gitignore
Copy-Item -Recurse -Force ..\novo\vemsus-app\* . ; Copy-Item -Recurse -Force ..\novo\vemsus-app\.* . -ErrorAction SilentlyContinue
git reset -q
```
O `git rm` só remove arquivos **versionados**: um `backend/.env` seu (ignorado pelo Git) fica intacto.
O `git reset -q` é importante: o `git rm` já deixa as remoções "preparadas", e sem o reset elas cairiam dentro do primeiro commit
(que ficaria com cara de ter apagado o projeto inteiro).

**Confira antes de commitar:**
```bash
git status --short | head -30
git ls-files | grep -iE "(^|/)\.env$" || echo "nenhum .env versionado"      # tem que dizer: nenhum .env versionado
git ls-files database | head                                                # a pasta database/ continua lá
```
**Teste local** (se algo falhar, corrija antes de commitar):
```bash
(cd frontend && pnpm install && pnpm typecheck && pnpm test:api && pnpm build)
(cd backend && pip install -r requirements-dev.txt && python -m pytest -q)
```

## 4. Commits pequenos e com nome claro
Padrão **Conventional Commits** (`tipo(escopo): resumo no imperativo`). Os tipos: `feat` (funcionalidade), `fix` (correção),
`docs`, `chore` (infra/rotina), `test`, `refactor`.

```bash
git add Dockerfile .dockerignore .gitignore deploy .github
git commit -m "chore: Docker com pnpm, Caddy, .dockerignore e CI no GitHub Actions"

git add backend
git commit -m "feat(backend): fontes de dados resilientes (datastore, recurso atual e CSV) e correções de segurança"

git add frontend -- ':(exclude)frontend/api' ':(exclude)frontend/tests' ':(exclude)frontend/scripts' ':(exclude)frontend/vercel.json'
git commit -m "feat(frontend): integra o site à API, mostra erros, remove dados fictícios e fontes de terceiros"

git add frontend/api frontend/tests frontend/scripts frontend/vercel.json
git commit -m "feat(vercel): API em funções Node com cache de CDN e testes de paridade com o Python"

git add docs README.md CHANGELOG.md
git commit -m "docs: guias de Vercel e GitHub, fontes de dados, falhas corrigidas e changelog"

git status                        # deve dizer: nothing to commit, working tree clean
git log --oneline -6
```
> Os commits intermediários não precisam rodar sozinhos (o `package.json` do commit 3 cita scripts do commit 4). O que importa é que a
> **branch inteira** passe nos testes, e o CI confere isso no Pull Request.

Regras de ouro: um assunto por commit; nunca `git add .` sem olhar o `git status`; mensagens que expliquem o *porquê*; nada de
`wip`/`ajustes`.

## 5. Enviar a branch e abrir o Pull Request
```bash
git push -u origin feat/integra-api-vercel
gh pr create --fill --base main        # ou abra o link que o git push imprime
```
No Pull Request: confira **Files changed**, aguarde o **CI** ficar verde (✓) e, se o projeto já estiver na Vercel, abra o **Preview**
(endereço temporário só desta branch). Depois, **Merge pull request** usando **Create a merge commit** ou **Rebase and merge**
(evite *Squash*: ele funde os 5 commits em 1 e perde a organização). Em seguida:
```bash
git switch main && git pull
git branch -d feat/integra-api-vercel
git push origin --delete feat/integra-api-vercel      # opcional: apaga a branch remota
```

## 6. Versionamento (SemVer + tags + Releases)
Formato `MAJOR.MINOR.PATCH`:
| Mudança | Sobe | Exemplo |
|---|---|---|
| Correção sem mudar o comportamento | PATCH | `0.1.0` → `0.1.1` |
| Funcionalidade nova compatível | MINOR | `0.1.1` → `0.2.0` |
| Mudança que quebra algo (ex.: contrato da API) | MAJOR | `0.x` → `1.0.0` |

Enquanto for `0.x`, é protótipo. O **`1.0.0` será o primeiro lançamento público** (domínio próprio, `noindex` removido).

**Publicar a `v0.1.0`** (depois do merge, na `main`):
```bash
git switch main && git pull
git tag -a v0.1.0 -m "Protótipo integrado: site + API (Python e Vercel) + deploy"
git push origin v0.1.0
gh release create v0.1.0 --title "v0.1.0: protótipo integrado" --notes-file CHANGELOG.md     # ou: GitHub › Releases › Draft a new release
```
**A cada nova versão:**
1. Mova os itens de `[Não lançado]` para uma seção nova no `CHANGELOG.md` (`## [0.2.0] - AAAA-MM-DD`).
2. Atualize `"version"` em `frontend/package.json` (`pnpm version minor --no-git-tag-version`).
3. Commit: `chore(release): v0.2.0` → merge → `git tag -a v0.2.0 -m "..."` → `git push origin v0.2.0` → Release.

Ver versões: `git tag --list`. Voltar o código a uma versão para olhar: `git switch --detach v0.1.0`.

## 7. Rotina do dia a dia
```bash
git switch main && git pull                        # sempre comece atualizado
git switch -c fix/busca-saude-mental               # branch: feat/..., fix/..., docs/..., chore/...
# ... edite ...
git status && git diff                             # revise o que vai entrar
git add -p                                         # escolha trechos (ou git add caminho/do/arquivo)
git commit -m "fix(busca): ignora a palavra 'saúde' nos termos de pesquisa"
git push -u origin HEAD
gh pr create --fill
```
**Desfazer com segurança (sem reescrever o histórico público):**
```bash
git restore caminho/arquivo          # descarta mudanças ainda não commitadas
git revert <sha>                     # cria um commit que desfaz outro (use isto na main)
```
Em produção, o caminho mais rápido é a Vercel: **Deployments › (versão anterior) › Instant Rollback / Promote to Production**.

## 8. Proteger a `main` (recomendado, 2 minutos)
**Settings › Branches › Add branch ruleset** (ou *branch protection rule*) para `main`: exigir Pull Request antes de merge e exigir que o
check **CI** passe. (As telas do GitHub mudam: se o nome estiver diferente, procure "Require a pull request" e "Require status checks".)

## 9. Conectar à Vercel
Importe `marabuco/VemSUS` na Vercel com **Root Directory = `frontend`** (veja `docs/VERCEL.md`). A branch `main` vira **Produção** e cada
Pull Request ganha um **Preview**.

## 10. Atenção por ser repositório público
* **`docs/design/`** contém o `.docx` da documentação (com nome de autor) e o brief. Se não quiser público, antes do passo 4 rode
  `git rm -r --cached docs/design` e acrescente `docs/design/` ao `.gitignore`.
* **Sem arquivo `LICENSE`**, ninguém tem permissão de reutilizar o código (vale "todos os direitos reservados"). Escolher a licença
  (MIT, Apache-2.0, GPL…) é decisão sua: GitHub › Add file › Create new file › digite `LICENSE` e use o seletor de modelos.
  Os **dados** são da Prefeitura, sob **ODbL** (já creditados no site).
* **Segredos:** `CKAN_API_TOKEN` e `ADMIN_TOKEN` só em `backend/.env` (ignorado pelo Git) ou nas *Environment Variables* da Vercel. Se
  um segredo for commitado por engano: **revogue-o primeiro**; só depois pense em limpar o histórico.
* Ative em **Settings › Code security** o *Secret scanning* e o *Dependabot alerts* (gratuitos em repositório público).
