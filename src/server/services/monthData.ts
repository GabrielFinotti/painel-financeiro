/** Busca e preparação dos dados brutos de um mês (sem HTTP nem DTO). */
import { addMonths } from "../models/finance";
import {
  findCurrentBalanceAnchor,
  listAllEntries,
  listBalanceAnchors,
  listCategories,
  listCommitments,
  listDayOffs,
  listEntriesByMonth,
  listSubcategories,
} from "../models/financeRepository";
import {
  carriedOccurrences,
  commitmentOccurrenceKey,
  entryOccurrenceKey,
  unpaidOccurrences,
  type PendingOccurrence,
} from "../models/monthRollover";
import { currentMonth } from "../utils/month";
import { commitmentOccurrence } from "./commitmentOccurrence";

/** Teto de meses varridos para ocorrências carregadas (20 anos). */
const MAX_ROLLOVER_MONTHS = 240;

export async function monthData(month: string) {
  const [
    allCommitments,
    monthEntries,
    allEntries,
    allCategories,
    allSubcategories,
    offs,
    anchor,
    anchors,
  ] = await Promise.all([
    listCommitments(),
    listEntriesByMonth(month),
    listAllEntries(),
    listCategories(),
    listSubcategories(),
    listDayOffs(),
    findCurrentBalanceAnchor(month),
    listBalanceAnchors(),
  ]);

  // O acompanhamento começa na âncora mais antiga; sem âncora, no mês
  // atual (para a prévia do mês seguinte já mostrar o que atravessa).
  const trackingStart = anchors[0]?.month ?? currentMonth(new Date());
  const firstOrigin = trackingStart < month ? trackingStart : month;

  // Pagamentos quitam ocorrências pela chave origem + mês de origem.
  // Lançamento antigo sem origin_month quita a ocorrência do próprio mês.
  const paidKeys = new Set<string>();
  for (const entry of allEntries) {
    if (entry.kind !== "expense" || entry.status !== "paid") continue;
    if (entry.commitmentId) {
      paidKeys.add(
        commitmentOccurrenceKey(
          entry.commitmentId,
          entry.originMonth ?? entry.month,
        ),
      );
    }
    if (entry.originEntryId) {
      paidKeys.add(entryOccurrenceKey(entry.originEntryId));
    }
  }

  const occurrences: PendingOccurrence[] = [];
  for (
    let origin = firstOrigin, steps = 0;
    origin <= month && steps < MAX_ROLLOVER_MONTHS;
    origin = addMonths(origin, 1), steps++
  ) {
    for (const commitment of allCommitments) {
      const occurrence = commitmentOccurrence(commitment, origin);
      if (!occurrence) continue;
      occurrences.push({
        key: commitmentOccurrenceKey(commitment.id, origin),
        description: occurrence.label,
        amountCents: occurrence.amountCents,
        dueDay: commitment.dueDay,
        categoryId: commitment.categoryId,
        originMonth: origin,
        commitmentId: commitment.id,
        essential: commitment.essential,
        installmentNumber: occurrence.installment?.number,
        totalInstallments: commitment.totalInstallments ?? undefined,
      });
    }
  }
  for (const entry of allEntries) {
    if (entry.kind !== "expense" || entry.status !== "pending") continue;
    if (entry.month < firstOrigin || entry.month > month) continue;
    occurrences.push({
      key: entryOccurrenceKey(entry.id),
      description: entry.description,
      amountCents: entry.amountCents,
      dueDay: entry.dueDay,
      categoryId: entry.categoryId,
      originMonth: entry.month,
      entryId: entry.id,
    });
  }

  const pendingOccurrences = unpaidOccurrences(occurrences, paidKeys).sort(
    (a, b) =>
      a.originMonth.localeCompare(b.originMonth) ||
      (a.dueDay ?? 99) - (b.dueDay ?? 99),
  );
  const carried = carriedOccurrences(pendingOccurrences, month);
  const ownOccurrences = pendingOccurrences.filter(
    (o) => o.originMonth === month,
  );
  const ownPendingCents = ownOccurrences.reduce(
    (sum, o) => sum + o.amountCents,
    0,
  );

  const paidExpenses = monthEntries.filter(
    (e) => e.kind === "expense" && e.status === "paid",
  );
  const income = monthEntries.filter((e) => e.kind === "income");

  return {
    allCommitments,
    monthEntries,
    allCategories,
    allSubcategories,
    offs,
    anchor: anchor ?? undefined,
    pendingOccurrences,
    ownOccurrences,
    carried,
    ownPendingCents,
    carriedPendingCents: carried.totalCents,
    /** Obrigações abertas do mês exibido: próprias + carregadas. */
    pendingCents: ownPendingCents + carried.totalCents,
    paidExpenses,
    income,
  };
}
