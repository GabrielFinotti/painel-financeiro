# Changelog

Todas as mudanças relevantes publicadas neste projeto serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e este projeto adota [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [0.2.0] - 2026-12-21

### Adicionado

- Prioridade de pagamento: seção após a meta ordenando as pendências pela consequência de atrasar (vencidas e carregadas, essenciais, demais por vencimento), mostrando quantas contas o saldo alcança nessa ordem e quanto falta para cada uma e para cobrir tudo. Compromisso essencial é marcado no cadastro (`essential`, migration aditiva `0004_payment_priority.sql`).
- Virada de mês segura: conta vencida e não paga atravessa para o mês seguinte como atrasada, ao lado da ocorrência nova daquele mês, entrando uma única vez em pendente, fechamento estimado e meta. A prévia do mês futuro mostra o que atravessa já descontado no saldo de abertura, sem dupla contagem, e pagar uma atrasada quita só aquela ocorrência (origem + mês de origem, migration aditiva `0003_month_rollover.sql`).
- Reconciliação endurecida: entrada bruta só é reconhecida com evidência forte (disponível já lançado, inclusive em partes, mais reserva separada registrada, fechando ao centavo, datas próximas, mesma origem quando declarada, sem reuso e sem ambiguidade), ficando fora de saldo, entradas, balanço e meta; sem evidência, vira pendência segurada fora dos totais, com motivo registrado. Identificador externo repetido com dados divergentes é sinalizado como conflito, não ignorado em silêncio.
- Âncoras de saldo datadas e históricas, com recusa de âncora futura ou anterior à vigente; movimentação até a data da âncora é tratada como já refletida no saldo informado.
- Invariantes de fechamento conferidas na visão mensal (saldo, entradas, saídas e pendências consistentes com as seções), com divergência sinalizada na tela e na API (`integrity`) sem bloquear o uso quando consistente.
- Testes de regressão da reconciliação, âncoras e invariantes com casos fictícios de valores redondos.
- Migration aditiva `0002_reconciliation_hardening.sql` (data/origem/reserva/vínculo nos lançamentos, evidência nos itens externos e âncoras datadas).

### Alterado

- Arquitetura reorganizada sem mudança de comportamento: back-end em MVC (models, controllers, services, routes, validation e views JSON) e front-end em MVVM (models, viewmodels, views e componentes um por arquivo), substituindo os arquivos únicos de servidor e interface.
- `dashboardService` quebrado em módulos por responsabilidade (ocorrência de compromissos e agregação por categoria) e regras de reconciliação em módulo puro próprio, sem mudança de comportamento, visual ou ordem das seções.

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
