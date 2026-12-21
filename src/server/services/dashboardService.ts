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
import { effectivePendingCents } from "../models/monthRollover";
import { paymentPriority } from "../models/paymentPriority";
import { checkClosingInvariants } from "../models/reconciliation";
import { listPaidEntriesByCommitment } from "../models/financeRepository";
import { currentMonth } from "../utils/month";
import { totalsByCategory } from "./categoryTotals";
import { monthData } from "./monthData";

export async function getDashboard(month: string) {
  const now = new Date();
  const thisMonth = currentMonth(now);
  const data = await monthData(month);
  const isCurrent = month === thisMonth;

  // Saldo: âncora informada do mês, ou fechamento encadeado a partir do
  // mês atual. Na prévia futura, as carregadas já foram descontadas no
  // fechamento anterior e não contam de novo no pendente efetivo.
  const carriedAlreadyDiscounted = !data.anchor && month > thisMonth;
  const pendingCents = effectivePendingCents({
    ownPendingCents: data.ownPendingCents,
    carriedPendingCents: data.carriedPendingCents,
    carriedAlreadyDiscounted,
  });
  let balanceCents = data.anchor?.balanceCents ?? 0;
  if (!data.anchor && month > thisMonth) {
    const chain: { month: string; pendingCents: number }[] = [];
    for (let m = thisMonth; m < month; m = addMonths(m, 1)) {
      const monthInfo = await monthData(m);
      // O mês atual desconta próprias + carregadas; os seguintes, só as
      // próprias, porque as carregadas já saíram no fechamento anterior.
      chain.push({
        month: m,
        pendingCents:
          m === thisMonth
            ? monthInfo.pendingCents
            : monthInfo.ownPendingCents,
      });
    }
    const currentAnchor =
      (await monthData(thisMonth)).anchor?.balanceCents ?? 0;
    balanceCents = chainMonths(currentAnchor, chain).at(-1)?.closingCents ?? 0;
  } else if (!data.anchor && month < thisMonth) {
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
    pendingCents,
    balanceCents,
    remainingDays: remaining,
    dayOffs: futureOffs,
  });

  const categoryName = (id: number | null) =>
    data.allCategories.find((c) => c.id === id)?.name ?? "Outros";
  const categoryColor = (id: number | null) =>
    data.allCategories.find((c) => c.id === id)?.color ?? "#9A9A9A";

  const effectiveOccurrences = carriedAlreadyDiscounted
    ? data.ownOccurrences
    : data.pendingOccurrences;
  const plannedByCategory = totalsByCategory(
    effectiveOccurrences.map((item) => ({
      categoryId: item.categoryId,
      amountCents: item.amountCents,
    })),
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

  const today = now.getUTCDate();
  const upcoming = data.pendingOccurrences.map((item) => ({
    id: item.key,
    description: item.description,
    amountCents: item.amountCents,
    dueDay: item.dueDay,
    category: categoryName(item.categoryId),
    commitmentId: item.commitmentId,
    entryId: item.entryId,
    originMonth: item.originMonth,
    carried: item.originMonth < month,
    overdue:
      item.originMonth < month ||
      (isCurrent && item.dueDay !== null && item.dueDay < today),
    alreadyDiscounted: carriedAlreadyDiscounted && item.originMonth < month,
    installmentNumber: item.installmentNumber,
    totalInstallments: item.totalInstallments,
  }));
  // Prioridade sobre as pendências efetivas (sem dupla contagem da prévia).
  const priority = paymentPriority(
    effectiveOccurrences.map((item) => ({
      key: item.key,
      description: item.description,
      amountCents: item.amountCents,
      dueDay: item.dueDay,
      originMonth: item.originMonth,
      overdue:
        item.originMonth < month ||
        (isCurrent && item.dueDay !== null && item.dueDay < today),
      essential: item.essential ?? false,
    })),
    balanceCents,
  );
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
    pendingCents,
    estimatedClosingCents: balanceCents - pendingCents,
    upcomingCents: upcoming
      .filter((item) => !item.alreadyDiscounted)
      .reduce((sum, item) => sum + item.amountCents, 0),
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
    pendingCents,
    ownPendingCents: data.ownPendingCents,
    carriedPendingCents: data.carriedPendingCents,
    carriedAlreadyDiscounted,
    carriedOverdue: {
      count: data.carried.count,
      totalCents: data.carried.totalCents,
      items: upcoming.filter((item) => item.carried),
    },
    estimatedClosingCents: balanceCents - pendingCents,
    goal,
    paymentPriority: priority,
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
