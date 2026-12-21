/** Busca e preparação dos dados brutos de um mês (sem HTTP nem DTO). */
import {
  findCurrentBalanceAnchor,
  listCategories,
  listCommitments,
  listDayOffs,
  listEntriesByMonth,
  listSubcategories,
} from "../models/financeRepository";
import { commitmentOccurrence } from "./commitmentOccurrence";

export async function monthData(month: string) {
  const [allCommitments, monthEntries, allCategories, allSubcategories, offs, anchor] =
    await Promise.all([
      listCommitments(),
      listEntriesByMonth(month),
      listCategories(),
      listSubcategories(),
      listDayOffs(),
      findCurrentBalanceAnchor(month),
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
    anchor: anchor ?? undefined,
    plannedFromCommitments,
    pendingEntries,
    paidExpenses,
    income,
    pendingCents,
  };
}

