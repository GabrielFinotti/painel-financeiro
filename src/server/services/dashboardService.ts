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
  monthDiff,
  remainingDaysInMonth,
  specialDebtRemaining,
} from "../models/finance";
import {
  listBalanceAnchorsByMonth,
  listCategories,
  listCommitments,
  listDayOffs,
  listEntriesByMonth,
  listPaidEntriesByCommitment,
  listSubcategories,
  type Commitment,
  type Entry,
} from "../models/financeRepository";
import { currentMonth } from "../utils/month";

/** Ocorrência planejada de um compromisso em um mês. */
function commitmentOccurrence(commitment: Commitment, month: string) {
  if (!commitment.active) return null;
  if (commitment.kind === "recurring") {
    if (monthDiff(commitment.startMonth, month) < 0) return null;
    return { amountCents: commitment.amountCents, label: commitment.description };
  }
  if (commitment.kind === "installment" && commitment.totalInstallments) {
    const occurrence = installmentOccurrence(
      {
        totalInstallments: commitment.totalInstallments,
        installmentCents: commitment.amountCents,
        startMonth: commitment.startMonth,
      },
      month,
    );
    if (!occurrence) return null;
    return {
      amountCents: occurrence.amountCents,
      label: `${commitment.description} (${occurrence.number}/${commitment.totalInstallments})`,
      installment: occurrence,
    };
  }
  return null; // special: sem valor mensal fixo, entra só quando pago/planejado
}

async function monthData(month: string) {
  const [allCommitments, monthEntries, allCategories, allSubcategories, offs, anchor] =
    await Promise.all([
      listCommitments(),
      listEntriesByMonth(month),
      listCategories(),
      listSubcategories(),
      listDayOffs(),
      listBalanceAnchorsByMonth(month),
    ]);

  const paidCommitmentIds = new Set(
    monthEntries
      .filter((e) => e.commitmentId && e.status === "paid")
      .map((e) => e.commitmentId as number),
  );

  const plannedFromCommitments = allCommitments
    .map((commitment) => {
      const occurrence = commitmentOccurrence(commitment, month);
      if (!occurrence || paidCommitmentIds.has(commitment.id)) return null;
      return {
        id: `commitment-${commitment.id}`,
        description: occurrence.label,
        amountCents: occurrence.amountCents,
        dueDay: commitment.dueDay,
        categoryId: commitment.categoryId,
        commitmentId: commitment.id,
        installment: "installment" in occurrence ? occurrence.installment : undefined,
      };
    })
    .filter(Boolean);

  const pendingEntries = monthEntries.filter(
    (e) => e.kind === "expense" && e.status === "pending",
  );
  const paidExpenses = monthEntries.filter(
    (e) => e.kind === "expense" && e.status === "paid",
  );
  const income = monthEntries.filter((e) => e.kind === "income");

  const pendingCents =
    plannedFromCommitments.reduce((sum, item) => sum + (item?.amountCents ?? 0), 0) +
    pendingEntries.reduce((sum, e) => sum + e.amountCents, 0);

  return {
    allCommitments,
    monthEntries,
    allCategories,
    allSubcategories,
    offs,
    anchor: anchor[0],
    plannedFromCommitments,
    pendingEntries,
    paidExpenses,
    income,
    pendingCents,
  };
}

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

  const plannedByCategory = new Map<string, { name: string; value: number; color: string }>();
  const addPlanned = (categoryId: number | null, amount: number) => {
    const name = categoryName(categoryId);
    const current = plannedByCategory.get(name) ?? {
      name,
      value: 0,
      color: categoryColor(categoryId),
    };
    current.value += amount;
    plannedByCategory.set(name, current);
  };
  data.plannedFromCommitments.forEach((item) =>
    addPlanned(item?.categoryId ?? null, item?.amountCents ?? 0),
  );
  data.pendingEntries.forEach((e) => addPlanned(e.categoryId, e.amountCents));

  const realizedByCategory = new Map<string, { name: string; value: number; color: string }>();
  data.paidExpenses.forEach((e) => {
    const name = categoryName(e.categoryId);
    const current = realizedByCategory.get(name) ?? {
      name,
      value: 0,
      color: categoryColor(e.categoryId),
    };
    current.value += e.amountCents;
    realizedByCategory.set(name, current);
  });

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

  return {
    month,
    isCurrent,
    readOnly: !isCurrent,
    balanceCents,
    pendingCents: data.pendingCents,
    estimatedClosingCents: balanceCents - data.pendingCents,
    goal,
    dayOffs: monthOffs.map((o) => o.date),
    upcoming: [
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
    ].sort((a, b) => (a.dueDay ?? 99) - (b.dueDay ?? 99)),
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
    balanceChart: [
      {
        name: "Entradas",
        value: data.income.reduce((sum, e) => sum + e.amountCents, 0),
        color: "#7EE8A2",
      },
      {
        name: "Saídas",
        value: data.paidExpenses.reduce((sum, e) => sum + e.amountCents, 0),
        color: "#FF3B47",
      },
    ],
    plannedByCategory: [...plannedByCategory.values()],
    realizedByCategory: [...realizedByCategory.values()],
    installmentPlans,
    specialDebts,
    categories: data.allCategories,
    subcategories: data.allSubcategories,
  };
}
