# Changelog

Todas as mudanças relevantes publicadas neste projeto serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e este projeto adota [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Não publicado]

### Alterado

- Arquitetura reorganizada sem mudança de comportamento: back-end em MVC (models, controllers, services, routes, validation e views JSON) e front-end em MVVM (models, viewmodels, views e componentes um por arquivo), substituindo os arquivos únicos de servidor e interface.

## [0.1.0] - 2026-12-20

Primeira versão pública do Painel Financeiro, a partir do estado amadurecido da versão pessoal em uso. Projeto pessoal aberto para acompanhamento, sem nenhum dado financeiro pessoal.

### Adicionado

- Aplicação standalone executável fora do ambiente pessoal: servidor HTTP local com Bun, cliente React desacoplado de SDK proprietário e banco SQLite via Drizzle ORM.
- Seletor de mês recalculando todas as seções, com saldo estimado encadeado entre meses e meses passados/futuros somente leitura.
- Meta única por dia do mês, com calendário de folgas e recálculo imediato.
- Vencidas e próximos vencimentos agrupados, últimas despesas e todas as despesas do mês paginadas.
- Balanço de entradas e saídas e gastos por categoria (Planejado/Realizado) em gráficos de pizza.
- Parceladas com parcela atual, total, pago e restante; pagamento especial para dívida sem valor fixo.
- Regras de integridade: pagamento com débito único idempotente, transferência entre contas próprias fora das despesas e reconciliação de movimentações externas sem dupla contagem.
- Migration inicial limpa com categorias genéricas e seed de demonstração claramente fictício e opcional.
- Testes automatizados das regras críticas e CI no GitHub Actions (typecheck, testes e build).
- README técnico com banner, badges, arquitetura e regras de negócio; `CONTRIBUTING.md` com Conventional Commits; licença Apache 2.0.

### Observações

- O desenvolvimento diário acontece primeiro no ambiente pessoal do autor. Este repositório recebe apenas versões consideradas maduras para publicação, quando solicitadas explicitamente.
