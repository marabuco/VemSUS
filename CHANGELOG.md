# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e versionamento [SemVer](https://semver.org/lang/pt-BR/).
Enquanto a versão for `0.x`, o projeto é um protótipo e qualquer coisa pode mudar. O `1.0.0` será o primeiro lançamento público.

## [Não lançado]

## [0.1.0] - 2026-11-27
Primeiro protótipo integrado (site + API + deploy).

### Adicionado
- Site React/Vite integrado a uma API própria; busca e distância calculadas no navegador (a localização não sai do aparelho).
- API em Python (FastAPI + SQLite) e API equivalente em funções Node para a Vercel (`frontend/api`), com teste de paridade.
- Fontes de dados resilientes: datastore, recurso atual do dataset (se o ID mudar) e arquivo CSV; datasets complementares opcionais (USF, Especializadas).
- `pnpm check:data`, `backend/scripts/explorar_portal.py` e `/api/diagnostico` para confirmar que as linhas reais chegam.
- Aviso de erro com "Tentar novamente", aviso de localização aproximada, créditos da fonte (ODbL) e data da base.
- Documentação: `docs/VERCEL.md`, `docs/GITHUB.md`, `docs/FONTES_DE_DADOS.md`, `docs/FALHAS_CORRIGIDAS.md`; CI no GitHub Actions.

### Corrigido
- Limite de requisições compartilhado entre todos os visitantes atrás do proxy; busca por "saúde" trazendo unidades erradas;
  data falsa de "última atualização"; fallback para unidades fictícias; token de administrador fraco; fontes e ícones de terceiros;
  `site.json` padrão em inglês. Lista completa (41 itens) em `docs/FALHAS_CORRIGIDAS.md`.

### Removido
- Dados fictícios (mock) do aplicativo, links de download quebrados no rodapé, `NavigationMap` e dependências sem uso.

[Não lançado]: https://github.com/marabuco/VemSUS/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/marabuco/VemSUS/releases/tag/v0.1.0
