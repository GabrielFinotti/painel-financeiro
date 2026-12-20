# Contribuindo

Obrigado pelo interesse no Painel Financeiro.

Este é um projeto pessoal aberto para acompanhamento, estudo e forks. Ele foi desenhado para a rotina do autor, então contribuições são bem-vindas principalmente em documentação, acessibilidade, testes, organização do código e melhorias que não alterem a premissa central do projeto.

## Antes de começar

- Leia o [README](./README.md), especialmente as regras de negócio.
- Verifique se já existe uma issue sobre o assunto.
- Para mudanças grandes, abra uma issue antes de implementar.
- Nunca inclua dados financeiros pessoais, credenciais, tokens ou bancos de dados reais em issues, commits ou pull requests. Use dados fictícios em exemplos e capturas de tela.

## Fluxo de trabalho

1. Faça um fork do repositório.
2. Crie uma branch a partir de `main`.
3. Implemente a mudança em commits pequenos e focados.
4. Rode as verificações disponíveis para a área alterada.
5. Atualize a documentação quando o comportamento mudar.
6. Abra um pull request explicando o problema, a solução e como ela foi testada.

Nomes de branch recomendados:

```text
feat/daily-goal-calendar
fix/duplicate-balance-debit
docs/business-rules
refactor/category-totals
test/monthly-projection
```

## Convenção de commits

Este projeto segue [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/):

```text
<tipo>(<escopo opcional>): <descrição no imperativo>
```

Exemplos:

```text
feat(goal): add day-off calendar to daily target
fix(balance): prevent duplicate debit on own-account transfer
docs(readme): document monthly projection rules
refactor(categories): extract category totals calculation
test(goal): cover target recalculation after day off
chore(release): publish version 0.2.0
```

Tipos aceitos:

| Tipo | Uso |
| --- | --- |
| `feat` | Nova funcionalidade |
| `fix` | Correção de bug |
| `docs` | Documentação |
| `refactor` | Mudança interna sem alterar comportamento |
| `perf` | Melhoria de desempenho |
| `test` | Testes automatizados |
| `build` | Build e dependências |
| `ci` | Integração contínua |
| `chore` | Manutenção geral |

Mudanças incompatíveis devem usar `!` após o tipo ou escopo e incluir um rodapé `BREAKING CHANGE:` com impacto e migração necessária.

## Pull requests

Um bom pull request deve conter:

- Resumo claro do que mudou e por quê.
- Referência à issue relacionada, quando existir.
- Capturas de tela com dados fictícios para mudanças visuais.
- Testes executados e resultado.
- Atualização do `CHANGELOG.md` na seção **Não publicado**, quando a mudança for relevante para quem acompanha o projeto.

Evite misturar refatoração ampla, mudança visual e nova funcionalidade no mesmo pull request.

## Publicação de versões

O desenvolvimento diário acontece primeiro no ambiente pessoal do autor. O repositório público recebe versões amadurecidas, publicadas manualmente com versionamento semântico e changelog.

Por isso, uma funcionalidade pode existir no uso diário antes de aparecer aqui. Isso não significa que ela foi abandonada; significa apenas que ainda não foi considerada pronta para publicação.

## Licença das contribuições

Ao contribuir, você concorda que sua contribuição será licenciada sob a [Apache License 2.0](./LICENSE), nos mesmos termos do projeto.
