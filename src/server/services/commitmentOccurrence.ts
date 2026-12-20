/** Ocorrência planejada de um compromisso em um mês. */
import { installmentOccurrence, monthDiff } from "../models/finance";
import type { Commitment } from "../models/financeRepository";

export function commitmentOccurrence(commitment: Commitment, month: string) {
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
