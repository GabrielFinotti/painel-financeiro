/**
 * Service: monta a visão mensal do painel a partir dos models.
 * Concentra as regras de apresentação do mês (saldo encadeado, meta,
 * vencimentos, categorias) sem conhecer HTTP.
 */
import {
  addMonths,
  chainMonths,
  dailyGoal,
  installmentOccurrence,
  remainingDaysInMonth,
  specialDebtRemaining,
} from "../models/finance";
import { checkClosingInvariants } from "../models/reconciliation";
import {
  listPaidEntriesByCommitment,
  type Entry,
} from "../models/financeRepository";
import { currentMonth } from "../utils/month";
import { totalsByCategory } from "./categoryTotals";
import { monthData } from "./monthData";

export async function getDashboard(month: string) {
  const now = new Date();
  const thisMonth = currentMonth(now);
  const data = await monthData(month);
  const isCurrent = month === thisMonth;

  // Saldo: âncora informada do mês, ou fechamento encadeado do mês anterior.
  let balanceCents = data.anchor?.balanceCents ?? 0;
  if (!data.anchor && month !== thisMonth) {
    const previous = await monthData(addMonths(month, -1));
    const previousAnchor = previous.anchor?.balanceCents ?? 0;
    balanceCents = chainMonths(previousAnchor, [
      { month: addMonths(month, -1), pendingCents: previous.pendingCents },
    ])[0].closingCents;
  }

  const monthOffs = data.offs.filter((o) => o.date.startsWith(month));
  const remaining = isCurrent
    ? remainingDaysInMonth(now)
    : month > thisMonth
      ? 30
      : 0;
  const futureOffs = isCurrent
    ? monthOffs.filter((o) => o.date >= now.toISOString().slice(0, 10)).length
    : monthOffs.length;

  const goal = dailyGoal({
    pendingCents: data.pendingCents,
    balanceCents,
    remainingDays: remaining,
    dayOffs: futureOffs,
  });

  const categoryName = (id: number | null) =>
    data.allCategories.find((c) => c.id === id)?.name ?? "Outros";
  const categoryColor = (id: number | null) =>
    data.allCategories.find((c) => c.id === id)?.color ?? "#9A9A9A";

  const plannedByCategory = totalsByCategory(
    [
      ...data.plannedFromCommitments.map((item) => ({
        categoryId: item?.categoryId ?? null,
        amountCents: item?.amountCents ?? 0,
      })),
      ...data.pendingEntries.map((e) => ({
        categoryId: e.categoryId,
        amountCents: e.amountCents,
      })),
    ],
    categoryName,
    categoryColor,
  );
  const realizedByCategory = totalsByCategory(
    data.paidExpenses.map((e) => ({
      categoryId: e.categoryId,
      amountCents: e.amountCents,
    })),
    categoryName,
    categoryColor,
  );

  const specialDebts = await Promise.all(
    data.allCommitments
      .filter((c) => c.kind === "special" && c.active)
      .map(async (commitment) => {
        const payments = await listPaidEntriesByCommitment(commitment.id);
        const paidCents = payments.reduce((sum, e) => sum + e.amountCents, 0);
        return {
          id: commitment.id,
          description: commitment.description,
          totalCents: commitment.amountCents,
          paidCents,
          remainingCents: specialDebtRemaining({
            totalCents: commitment.amountCents,
            paidCents,
          }),
        };
      }),
  );

  const installmentPlans = data.allCommitments
    .filter((c) => c.kind === "installment" && c.active && c.totalInstallments)
    .map((commitment) => {
      const occurrence = installmentOccurrence(
        {
          totalInstallments: commitment.totalInstallments as number,
          installmentCents: commitment.amountCents,
          startMonth: commitment.startMonth,
        },
        month,
      );
      return {
        id: commitment.id,
        description: commitment.description,
        totalInstallments: commitment.totalInstallments,
        installmentCents: commitment.amountCents,
        current: occurrence?.number ?? null,
        paidBeforeCents: occurrence?.paidBeforeCents ?? 0,
        remainingAfterCents: occurrence?.remainingAfterCents ?? 0,
      };
    });

  const upcoming = [
      ...data.plannedFromCommitments.map((item) => ({
        id: item?.id,
        description: item?.description,
        amountCents: item?.amountCents,
        dueDay: item?.dueDay,
        category: categoryName(item?.categoryId ?? null),
        commitmentId: item?.commitmentId,
      })),
      ...data.pendingEntries.map((e: Entry) => ({
        id: `entry-${e.id}`,
        description: e.description,
        amountCents: e.amountCents,
        dueDay: e.dueDay,
        category: categoryName(e.categoryId),
        entryId: e.id,
      })),
    ].sort((a, b) => (a.dueDay ?? 99) - (b.dueDay ?? 99));
  const incomeCents = data.income.reduce((sum, e) => sum + e.amountCents, 0);
  const paidExpensesCents = data.paidExpenses.reduce(
    (sum, e) => sum + e.amountCents,
    0,
  );
  const balanceChart = [
    { name: "Entradas", value: incomeCents, color: "#7EE8A2" },
    { name: "Saídas", value: paidExpensesCents, color: "#FF3B47" },
  ];
  // Invariantes de fechamento: divergência é sinalizada, nunca silenciosa.
  const integrity = checkClosingInvariants({
    balanceCents,
    incomeCents,
    paidExpensesCents,
    pendingCents: data.pendingCents,
    estimatedClosingCents: balanceCents - data.pendingCents,
    upcomingCents: upcoming.reduce((sum, item) => sum + (item.amountCents ?? 0), 0),
    plannedByCategoryCents: plannedByCategory.reduce(
      (sum, slice) => sum + slice.value,
      0,
    ),
    realizedByCategoryCents: realizedByCategory.reduce(
      (sum, slice) => sum + slice.value,
      0,
    ),
    balanceChartCents: balanceChart.reduce((sum, slice) => sum + slice.value, 0),
  });
  if (!integrity.ok) {
    console.warn(
      `[integridade] ${month}: ${integrity.issues.join(" ")}`,
    );
  }

  return {
    month,
    isCurrent,
    readOnly: !isCurrent,
    balanceCents,
    pendingCents: data.pendingCents,
    estimatedClosingCents: balanceCents - data.pendingCents,
    goal,
    dayOffs: monthOffs.map((o) => o.date),
    upcoming,
    expenses: data.monthEntries
      .filter((e) => e.kind === "expense")
      .map((e) => ({
        id: e.id,
        description: e.description,
        amountCents: e.amountCents,
        status: e.status,
        category: categoryName(e.categoryId),
        dueDay: e.dueDay,
      })),
    balanceChart,
    plannedByCategory,
    realizedByCategory,
    installmentPlans,
    specialDebts,
    integrity,
    categories: data.allCategories,
    subcategories: data.allSubcategories,
  };
}
