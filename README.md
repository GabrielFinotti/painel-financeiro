<div align="center">

<img src="./docs/assets/banner.svg" alt="Painel Financeiro" width="100%" />

# Painel Financeiro

**Um dashboard pessoal que transforma renda variável em uma meta diária acionável.**

[![Status](https://img.shields.io/badge/status-em%20desenvolvimento-FF3B47?style=for-the-badge)](./CHANGELOG.md)
[![License](https://img.shields.io/badge/license-Apache--2.0-111111?style=for-the-badge)](./LICENSE)
[![React](https://img.shields.io/badge/React-19-111111?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-111111?style=for-the-badge&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-111111?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com)
[![SQLite](https://img.shields.io/badge/SQLite-local-111111?style=for-the-badge&logo=sqlite&logoColor=57C7E3)](https://www.sqlite.org)
[![Bun](https://img.shields.io/badge/Bun-runtime-111111?style=for-the-badge&logo=bun&logoColor=FBF0DF)](https://bun.sh)

[Visão geral](#visão-geral) ·
[Funcionalidades](#funcionalidades) ·
[Arquitetura](#arquitetura) ·
[Stack](#stack) ·
[Desenvolvimento](#desenvolvimento) ·
[Roadmap](#roadmap) ·
[Licença](#licença)

</div>

> [!IMPORTANT]
> Este é um projeto pessoal, desenhado para a minha rotina de trabalho por aplicativo. O repositório é aberto para acompanhamento, estudo e forks, mas não é um produto genérico. Nenhum dado financeiro pessoal é publicado aqui.

## Visão geral

O Painel Financeiro resolve um problema específico de quem tem renda diária e variável: o saldo da conta, sozinho, não diz quanto ainda precisa ser feito para fechar o mês.

A aplicação combina pendências, saldo disponível e dias restantes trabalháveis para calcular uma **meta diária viva**:

```text
meta diária = (pendências do mês - saldo disponível) / dias restantes trabalháveis
```

Quando entra dinheiro, a meta diminui. Quando surge uma despesa, ela aumenta. Quando um dia de folga é marcado no calendário, o valor é redistribuído entre os dias restantes.

O objetivo não é prever o futuro. É responder, todos os dias, a uma pergunta operacional:

> **Quanto eu preciso fazer hoje para não deixar contas para trás?**

## Funcionalidades

| Área | Descrição |
| --- | --- |
| Meta por dia do mês | Valor único recalculado a partir de pendências, saldo e dias restantes, com calendário de folgas |
| Saldo e projeção | Saldo atual, saldo estimado e encadeamento do fechamento entre meses |
| Seletor de mês | Navegação entre meses passados, atual e futuros, com recálculo completo das seções |
| Vencidas e próximos vencimentos | Todas as contas vencidas e próximas agrupadas em uma única leitura |
| Virada de mês segura | Conta vencida e não paga atravessa para o mês seguinte como atrasada, ao lado da ocorrência nova, sem dupla contagem |
| Prioridade de pagamento | Ordem sugerida das pendências pela consequência de atrasar, com cobertura do saldo e falta por conta |
| Despesas | Últimos lançamentos e lista completa do mês com paginação |
| Categorias | Gastos por categoria e subcategoria em gráficos Planejado e Realizado |
| Balanço | Entradas e saídas em gráfico de pizza |
| Parceladas | Parcela atual, total, valor pago e valor restante |
| Pagamentos especiais | Dívidas sem valor mensal fixo, com total, abatido e restante |
| Reconciliação | Entrada bruta reconhecida só com evidência forte; divergente fica fora dos totais até confirmação |

## Regras de negócio

As regras abaixo fazem parte do desenho do projeto e explicam várias decisões da interface:

- Um pagamento informado debita o saldo **uma única vez**, mesmo quando o dinheiro passa por mais de uma conta.
- Transferência entre contas próprias não é despesa.
- Categorias e subcategorias existem apenas para despesas. Entradas não recebem categoria.
- Movimentação sem categoria clara não entra no saldo nem nos totais até ser confirmada.
- Entrada bruta importada só é reconhecida automaticamente quando fecha ao centavo com valor disponível já lançado (inclusive em partes) mais a reserva separada registrada, com datas próximas, mesma origem quando declarada, sem reuso de lançamento já vinculado e sem ambiguidade. Reconhecida, ela fica fora de saldo, entradas, balanço e meta; a reserva fica fora de tudo. Sem essa evidência, vira pendência segurada fora dos totais.
- Âncora de saldo é datada: âncora futura ou anterior à vigente é recusada, e movimentação até a data da âncora é tratada como já refletida no saldo informado.
- As invariantes de fechamento (saldo, entradas, saídas e pendências consistentes entre si e com as seções) são conferidas a cada visão mensal; divergência é sinalizada na tela em vez de publicar número errado em silêncio.
- O saldo informado pelo usuário prevalece sobre valores derivados; divergências são reconciliadas antes de novos lançamentos.
- Meses futuros são projeções somente leitura. Pagamentos só são marcados no mês atual.
- O fechamento estimado de um mês é a abertura do mês seguinte, inclusive quando negativo.
- Na virada de mês, ocorrência vencida e não paga atravessa como atrasada ao lado da ocorrência nova, entrando uma única vez em pendente, estimado e meta. Na prévia de mês futuro ela aparece como já descontada no saldo que vem, sem contar duas vezes. Pagar uma atrasada quita só aquela ocorrência, identificada pela origem e pelo mês em que venceu.
- A meta diária não separa valor bruto e líquido. A leitura é um único número por dia.
- Quando o saldo não cobre todas as pendências, a prioridade de pagamento ordena pela consequência de atrasar: vencidas (incluindo as carregadas da virada) primeiro, essenciais para morar, trabalhar ou manter proteção ativa depois, e o restante por vencimento, mostrando quanto o saldo alcança e quanto falta para cada conta.

## Arquitetura

```mermaid
flowchart TD
    UI[Interface React] --> QUERY[TanStack React Query]
    QUERY --> ACTIONS[Ações de servidor]
    ACTIONS --> VALIDATION[Validação com Zod]
    VALIDATION --> DB[(SQLite)]
    ACTIONS --> RULES[Regras financeiras]
    RULES --> GOAL[Meta diária]
    RULES --> FORECAST[Projeção entre meses]
    RULES --> REPORTS[Categorias e balanço]
```

### Fluxo de lançamento

```mermaid
flowchart LR
    INPUT[Entrada, despesa ou pagamento informado] --> CLASSIFY[Categorização]
    CLASSIFY --> POST[Lançamento único]
    POST --> BALANCE[Saldo atualizado]
    BALANCE --> RECALC[Meta e projeções recalculadas]
    CHECK[Verificação de movimentações] --> MATCH{Confere?}
    MATCH -->|Sim| BALANCE
    MATCH -->|Não| HOLD[Fora dos totais até confirmação]
    HOLD --> CLASSIFY
```

## Stack

| Camada | Tecnologia |
| --- | --- |
| Interface | React 19, TypeScript |
| Estilização | Tailwind CSS 4, tema preto OLED e vermelho `#FF3B47` |
| Dados no cliente | TanStack React Query |
| Gráficos | Recharts |
| Servidor | HTTP local com Bun, validação com Zod |
| Banco de dados | SQLite |
| ORM e migrations | Drizzle ORM |
| Runtime e build | Bun |

## Estrutura do projeto

O back-end segue **MVC**: models concentram dados e regras puras, controllers são handlers HTTP finos e a view é a resposta JSON da API. O front-end segue **MVVM**: models são os tipos do domínio, a viewmodel (hook) concentra estado, chamadas à API e lógica de apresentação, e a view só compõe componentes.

```text
.
├── .github/workflows/   # CI: typecheck, testes e build
├── docs/assets/         # Banner e imagens da documentação
├── migrations/          # Migrations SQL do SQLite
├── scripts/             # Migration e seed de demonstração
├── src/
│   ├── client/          # Front-end React em MVVM
│   │   ├── models/      # Tipos e entidades do domínio no cliente
│   │   ├── viewmodels/  # Estado, chamadas à API e lógica de apresentação
│   │   ├── views/       # Telas que compõem os componentes
│   │   ├── components/  # Componentes reutilizáveis, um por arquivo
│   │   ├── api/         # Cliente HTTP da API
│   │   └── utils/       # Formatação, datas e paginação
│   └── server/          # Back-end Bun em MVC
│       ├── models/      # Schema, conexão SQLite, regras puras e repositório
│       ├── controllers/ # Handlers HTTP finos, um por recurso
│       ├── services/    # Montagem da visão mensal e regras do painel
│       ├── routes/      # Registro de rotas e arquivos estáticos
│       ├── validation/  # Schemas Zod de entrada da API
│       ├── views/       # Respostas JSON (a "view" do back-end)
│       └── utils/       # Utilitários do servidor
├── tests/               # Testes das regras críticas
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
└── README.md
```

> Limite atual da versão standalone: não há integração externa de importação bancária. A reconciliação endurecida vive como regra pura testada mais integração mínima de API (`POST /api/reconciliation`, entradas com `occurredOn`/`origin`/`reserveCents` e âncora com `anchoredOn`); quem importa movimentações é um processo externo do usuário.
>
> A versão publicada aqui é standalone e roda fora do ambiente pessoal do autor. A versão de uso diário continua evoluindo primeiro no ambiente pessoal e só é publicada quando amadurece.

## Desenvolvimento

### Estado atual

O desenvolvimento acontece primeiro no uso real. Funcionalidades são testadas, ajustadas e, quando necessário, descartadas antes de serem publicadas.

Este repositório recebe apenas versões consideradas maduras. Isso significa que o código publicado pode estar atrás da versão usada no dia a dia. A publicação é manual e acompanhada de changelog.

### Rodando localmente

Pré-requisito: [Bun](https://bun.sh) instalado.

```bash
bun install --frozen-lockfile
bun run db:migrate
bun run db:seed   # opcional: dados de demonstração fictícios
bun run build
bun run start
```

Depois abra `http://localhost:3000`. O banco SQLite é criado em `./data/painel-financeiro.db` (configurável via `DATABASE_PATH`, veja `.env.example`) e nunca deve ser commitado.

Para desenvolvimento com recarregamento:

```bash
bun run dev
```

Verificações:

```bash
bun run typecheck
bun run test
bun run build
```

### Convenção de commits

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

Tipos utilizados:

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

Mudanças incompatíveis devem usar `!` após o tipo ou escopo e incluir um rodapé `BREAKING CHANGE:` explicando o impacto e a migração necessária.

### Versionamento e releases

- Versionamento semântico: `MAJOR.MINOR.PATCH`.
- `feat` incrementa a versão menor.
- `fix` incrementa a correção.
- `BREAKING CHANGE` incrementa a versão maior.
- Mudanças publicadas são registradas em [`CHANGELOG.md`](./CHANGELOG.md), no formato *Keep a Changelog*.
- Releases só são criadas quando uma versão está madura para publicação.

## Desenvolvimento assistido por IA

Este projeto é desenvolvido com assistência de IA, usando o Muse como parceiro de implementação.

Eu defino o produto, as regras financeiras, as prioridades e valido cada entrega no uso real. O código, a documentação e as revisões são produzidos em conjunto a partir dessas decisões.

Atualmente estou sem computador pessoal, então o ambiente do Muse também funciona como meu ambiente de desenvolvimento. O repositório público é a forma de registrar o projeto com estrutura profissional enquanto construo essa base.

## Roadmap

Este roadmap descreve a maturação do **repositório público**, não a lista diária de ajustes da versão pessoal em uso. Funcionalidades do dia a dia são testadas primeiro no ambiente do autor e só entram aqui quando estão prontas para publicação.

- [ ] Publicar capturas de tela com dados fictícios
- [ ] Documentar o modelo de dados
- [x] Adicionar testes para meta diária e projeção entre meses
- [x] Criar dados de demonstração sem informações pessoais
- [x] Adaptar a aplicação para execução local a partir de um clone limpo
- [x] Adicionar CI para typecheck, testes e build
- [ ] Registrar decisões relevantes em `docs/decisions`

## Contribuições e forks

Forks são bem-vindos. Se a ideia de uma meta diária viva fizer sentido para outra rotina, o código pode ser adaptado livremente dentro dos termos da licença.

Issues com sugestões sobre fluxo, regras financeiras, acessibilidade e documentação também são bem-vindas. Como este é um projeto pessoal, mudanças que alterem a premissa central podem não ser incorporadas à versão principal.

Consulte [`CONTRIBUTING.md`](./CONTRIBUTING.md) para o fluxo de contribuição e o padrão de commits.

## Licença

Distribuído sob a licença Apache 2.0. Consulte [`LICENSE`](./LICENSE) para mais informações.

---

<div align="center">

**Renda variável. Contas reais. Uma meta clara por dia.**

</div>
