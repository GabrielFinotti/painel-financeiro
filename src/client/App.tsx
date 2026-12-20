import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

interface ChartSlice {
  name: string;
  value: number;
  color: string;
}

interface Dashboard {
  month: string;
  isCurrent: boolean;
  readOnly: boolean;
  balanceCents: number;
  pendingCents: number;
  estimatedClosingCents: number;
  goal: { missingCents: number; workableDays: number; goalPerDayCents: number };
  dayOffs: string[];
  upcoming: {
    id: string;
    description: string;
    amountCents: number;
    dueDay: number | null;
    category: string;
    commitmentId?: number;
    entryId?: number;
  }[];
  expenses: {
    id: number;
    description: string;
    amountCents: number;
    status: "pending" | "paid";
    category: string;
    dueDay: number | null;
  }[];
  balanceChart: ChartSlice[];
  plannedByCategory: ChartSlice[];
  realizedByCategory: ChartSlice[];
  installmentPlans: {
    id: number;
    description: string;
    totalInstallments: number;
    installmentCents: number;
    current: number | null;
    paidBeforeCents: number;
    remainingAfterCents: number;
  }[];
  specialDebts: {
    id: number;
    description: string;
    totalCents: number;
    paidCents: number;
    remainingCents: number;
  }[];
  categories: { id: number; name: string; color: string }[];
}

const money = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string): string {
  const [year, mon] = month.split("-").map(Number);
  return new Date(Date.UTC(year, mon - 1, 1)).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

async function fetchDashboard(month: string): Promise<Dashboard> {
  const response = await fetch(`/api/month?month=${month}`);
  if (!response.ok) throw new Error("Falha ao carregar o mês.");
  return response.json();
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4">
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-neutral-300 uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Donut({ data }: { data: ChartSlice[] }) {
  const visible = data.filter((slice) => slice.value > 0);
  if (visible.length === 0) {
    return <p className="text-sm text-neutral-500">Sem dados neste mês.</p>;
  }
  return (
    <div>
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie data={visible} dataKey="value" innerRadius={45} outerRadius={75}>
            {visible.map((slice) => (
              <Cell key={slice.name} fill={slice.color} />
            ))}
          </Pie>
          <Tooltip formatter={(value: number) => money(value)} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="space-y-1 text-sm">
        {visible.map((slice) => (
          <li key={slice.name} className="flex justify-between">
            <span>
              <span
                className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: slice.color }}
              />
              {slice.name}
            </span>
            <span>{money(slice.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Janela de páginas com no máximo 4 números, reticências e última página. */
export function pageWindow(page: number, totalPages: number): (number | "…")[] {
  if (totalPages <= 4) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (page <= 2) return [1, 2, 3, "…", totalPages];
  if (page >= totalPages - 1) return [1, "…", totalPages - 2, totalPages - 1, totalPages];
  return [1, "…", page, page + 1, "…", totalPages];
}

export function App() {
  const today = new Date();
  const thisMonth = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}`;
  const [month, setMonth] = useState(thisMonth);
  const [page, setPage] = useState(1);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<"income" | "expense">("expense");
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["month", month],
    queryFn: () => fetchDashboard(month),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["month", month] });

  const toggleDayOff = useMutation({
    mutationFn: (date: string) =>
      fetch("/api/day-offs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date }),
      }),
    onSuccess: invalidate,
  });

  const addEntry = useMutation({
    mutationFn: () =>
      fetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          description,
          amountCents: Math.round(Number(amount.replace(",", ".")) * 100),
          month,
          categoryId: kind === "expense" ? categoryId : undefined,
          status: "paid",
        }),
      }),
    onSuccess: () => {
      setDescription("");
      setAmount("");
      invalidate();
    },
  });

  const payUpcoming = useMutation({
    mutationFn: (item: Dashboard["upcoming"][number]) =>
      fetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "expense",
          description: item.description,
          amountCents: item.amountCents,
          month,
          dueDay: item.dueDay ?? undefined,
          commitmentId: item.commitmentId,
          status: "paid",
          paymentKey: `pay-${item.id}-${month}`,
        }),
      }),
    onSuccess: invalidate,
  });

  const daysInMonth = useMemo(() => {
    const [year, mon] = month.split("-").map(Number);
    return new Date(Date.UTC(year, mon, 0)).getUTCDate();
  }, [month]);

  if (isLoading) return <main className="p-6">Carregando…</main>;
  if (error || !data) return <main className="p-6">Erro ao carregar o painel.</main>;

  const totalPages = Math.max(1, Math.ceil(data.expenses.length / 5));
  const pageExpenses = data.expenses.slice((page - 1) * 5, page * 5);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 pb-10">
      <header className="flex items-center justify-between pt-2">
        <button
          className="rounded-lg border border-neutral-800 px-3 py-1.5"
          onClick={() => {
            setMonth(shiftMonth(month, -1));
            setPage(1);
          }}
          aria-label="Mês anterior"
        >
          ←
        </button>
        <div className="text-center">
          <h1 className="text-lg font-bold capitalize">{monthLabel(month)}</h1>
          {month !== thisMonth && (
            <button
              className="text-xs text-[#FF3B47]"
              onClick={() => setMonth(thisMonth)}
            >
              voltar ao mês atual
            </button>
          )}
        </div>
        <button
          className="rounded-lg border border-neutral-800 px-3 py-1.5"
          onClick={() => {
            setMonth(shiftMonth(month, 1));
            setPage(1);
          }}
          aria-label="Próximo mês"
        >
          →
        </button>
      </header>

      <Card title="Saldo">
        <p className="text-3xl font-extrabold">{money(data.balanceCents)}</p>
        <p className="mt-1 text-sm text-neutral-400">
          Pendências: {money(data.pendingCents)} · Fechamento estimado:{" "}
          <span className={data.estimatedClosingCents < 0 ? "text-[#FF3B47]" : ""}>
            {money(data.estimatedClosingCents)}
          </span>
        </p>
        {data.readOnly && (
          <p className="mt-1 text-xs text-neutral-500">
            Mês somente leitura: projeção ou histórico.
          </p>
        )}
      </Card>

      <Card title="Meta por dia do mês">
        <p className="text-3xl font-extrabold text-[#FF3B47]">
          {money(data.goal.goalPerDayCents)}
          <span className="text-base font-medium text-neutral-400"> / dia</span>
        </p>
        <p className="mt-1 text-sm text-neutral-400">
          Faltam {money(data.goal.missingCents)} em {data.goal.workableDays}{" "}
          dias trabalháveis. Toque em um dia para marcar folga.
        </p>
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const date = `${month}-${String(day).padStart(2, "0")}`;
            const isOff = data.dayOffs.includes(date);
            return (
              <button
                key={date}
                disabled={data.readOnly}
                onClick={() => toggleDayOff.mutate(date)}
                className={`rounded-lg py-1.5 text-sm ${
                  isOff
                    ? "bg-[#FF3B47] font-bold text-white"
                    : "border border-neutral-800 text-neutral-300"
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Balanço do mês">
        <Donut data={data.balanceChart} />
      </Card>

      <Card title="Vencidas e próximos vencimentos">
        {data.upcoming.length === 0 ? (
          <p className="text-sm text-neutral-500">Nada pendente neste mês.</p>
        ) : (
          <ul className="divide-y divide-neutral-900">
            {data.upcoming.map((item) => (
              <li key={item.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium">{item.description}</p>
                  <p className="text-xs text-neutral-500">
                    {item.category}
                    {item.dueDay ? ` · vence dia ${item.dueDay}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span>{money(item.amountCents)}</span>
                  {!data.readOnly && (
                    <button
                      className="rounded-lg bg-[#FF3B47] px-3 py-1 text-sm font-semibold text-white"
                      onClick={() => payUpcoming.mutate(item)}
                    >
                      Pagar
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Últimas despesas">
        <ul className="divide-y divide-neutral-900">
          {data.expenses.slice(0, 5).map((expense) => (
            <li key={expense.id} className="flex justify-between py-2">
              <span>
                {expense.description}
                <span className="ml-2 text-xs text-neutral-500">
                  {expense.category} · {expense.status === "paid" ? "pago" : "pendente"}
                </span>
              </span>
              <span>{money(expense.amountCents)}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Todas as despesas do mês">
        <ul className="divide-y divide-neutral-900">
          {pageExpenses.map((expense) => (
            <li key={expense.id} className="flex justify-between py-2">
              <span>{expense.description}</span>
              <span>{money(expense.amountCents)}</span>
            </li>
          ))}
        </ul>
        <nav className="mt-3 flex items-center justify-center gap-2 text-sm">
          <button
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="rounded-lg border border-neutral-800 px-3 py-1 disabled:opacity-40"
          >
            Anterior
          </button>
          {pageWindow(page, totalPages).map((item, index) =>
            item === "…" ? (
              <span key={`ellipsis-${index}`} className="text-neutral-500">…</span>
            ) : (
              <button
                key={item}
                onClick={() => setPage(item)}
                className={`rounded-lg px-3 py-1 ${
                  item === page
                    ? "bg-[#FF3B47] font-bold text-white"
                    : "border border-neutral-800"
                }`}
              >
                {item}
              </button>
            ),
          )}
          <button
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
            className="rounded-lg border border-neutral-800 px-3 py-1 disabled:opacity-40"
          >
            Próxima
          </button>
        </nav>
        <p className="mt-2 text-center text-xs text-neutral-500">
          Página {page} de {totalPages}
        </p>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Gastos por categoria · Planejado">
          <Donut data={data.plannedByCategory} />
        </Card>
        <Card title="Gastos por categoria · Realizado">
          <Donut data={data.realizedByCategory} />
        </Card>
      </div>

      <Card title="Parceladas">
        {data.installmentPlans.length === 0 ? (
          <p className="text-sm text-neutral-500">Nenhum parcelamento ativo.</p>
        ) : (
          <ul className="divide-y divide-neutral-900">
            {data.installmentPlans.map((plan) => (
              <li key={plan.id} className="py-2">
                <div className="flex justify-between">
                  <span className="font-medium">{plan.description}</span>
                  <span>
                    {plan.current ?? "-"}/{plan.totalInstallments} ·{" "}
                    {money(plan.installmentCents)}
                  </span>
                </div>
                <p className="text-xs text-neutral-500">
                  Pago antes: {money(plan.paidBeforeCents)} · Falta depois:{" "}
                  {money(plan.remainingAfterCents)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {data.specialDebts.length > 0 && (
        <Card title="Pagamento especial">
          <ul className="divide-y divide-neutral-900">
            {data.specialDebts.map((debt) => (
              <li key={debt.id} className="py-2">
                <div className="flex justify-between">
                  <span className="font-medium">{debt.description}</span>
                  <span>falta {money(debt.remainingCents)}</span>
                </div>
                <p className="text-xs text-neutral-500">
                  Total {money(debt.totalCents)} · abatido {money(debt.paidCents)}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!data.readOnly && (
        <Card title="Novo lançamento">
          <form
            className="grid gap-2 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              addEntry.mutate();
            }}
          >
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value as "income" | "expense")}
              className="rounded-lg border border-neutral-800 bg-black px-3 py-2"
            >
              <option value="expense">Despesa</option>
              <option value="income">Entrada</option>
            </select>
            <input
              required
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Descrição"
              className="rounded-lg border border-neutral-800 bg-black px-3 py-2"
            />
            <input
              required
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Valor (ex.: 50,00)"
              className="rounded-lg border border-neutral-800 bg-black px-3 py-2"
            />
            {kind === "expense" && (
              <select
                value={categoryId ?? ""}
                onChange={(event) =>
                  setCategoryId(event.target.value ? Number(event.target.value) : undefined)
                }
                className="rounded-lg border border-neutral-800 bg-black px-3 py-2"
              >
                <option value="">Categoria</option>
                {data.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="submit"
              className="rounded-lg bg-[#FF3B47] px-4 py-2 font-semibold text-white sm:col-span-2"
            >
              Lançar
            </button>
          </form>
        </Card>
      )}
    </main>
  );
}
