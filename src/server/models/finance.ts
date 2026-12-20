/**
 * Regras financeiras puras do Painel Financeiro.
 * Todos os valores monetários são centavos inteiros.
 */

export interface DailyGoalInput {
  /** Total ainda pendente no mês, em centavos. */
  pendingCents: number;
  /** Saldo disponível atual, em centavos. */
  balanceCents: number;
  /** Dias corridos restantes no mês, incluindo hoje. */
  remainingDays: number;
  /** Folgas marcadas dentro dos dias restantes. */
  dayOffs: number;
}

export interface DailyGoal {
  /** Quanto falta para fechar o mês, em centavos. Nunca negativo. */
  missingCents: number;
  /** Dias efetivamente trabalháveis. */
  workableDays: number;
  /** Meta por dia trabalhável, em centavos. Zero quando nada falta. */
  goalPerDayCents: number;
}

export function dailyGoal(input: DailyGoalInput): DailyGoal {
  const missingCents = Math.max(0, input.pendingCents - input.balanceCents);
  const workableDays = Math.max(0, input.remainingDays - input.dayOffs);
  const goalPerDayCents =
    missingCents === 0 || workableDays === 0
      ? 0
      : Math.ceil(missingCents / workableDays);
  return { missingCents, workableDays, goalPerDayCents };
}

export interface MonthProjection {
  month: string; // YYYY-MM
  openingCents: number;
  pendingCents: number;
  closingCents: number;
}

/**
 * Encadeia meses: o fechamento estimado de um mês é a abertura do seguinte,
 * inclusive quando o resultado é negativo.
 */
export function chainMonths(
  openingCents: number,
  months: { month: string; pendingCents: number }[],
): MonthProjection[] {
  const result: MonthProjection[] = [];
  let opening = openingCents;
  for (const m of months) {
    const closingCents = opening - m.pendingCents;
    result.push({
      month: m.month,
      openingCents: opening,
      pendingCents: m.pendingCents,
      closingCents,
    });
    opening = closingCents;
  }
  return result;
}

export function addMonths(month: string, delta: number): string {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthDiff(from: string, to: string): number {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export interface InstallmentPlan {
  totalInstallments: number;
  installmentCents: number;
  /** Mês da primeira parcela, YYYY-MM. */
  startMonth: string;
}

export interface InstallmentOccurrence {
  /** Número da parcela no mês, começando em 1. */
  number: number;
  amountCents: number;
  paidBeforeCents: number;
  remainingAfterCents: number;
}

/** Ocorrência de um parcelamento em um mês, ou null se fora do período. */
export function installmentOccurrence(
  plan: InstallmentPlan,
  month: string,
): InstallmentOccurrence | null {
  const index = monthDiff(plan.startMonth, month);
  if (index < 0 || index >= plan.totalInstallments) return null;
  return {
    number: index + 1,
    amountCents: plan.installmentCents,
    paidBeforeCents: index * plan.installmentCents,
    remainingAfterCents:
      (plan.totalInstallments - index - 1) * plan.installmentCents,
  };
}

export interface SpecialDebt {
  totalCents: number;
  paidCents: number;
}

/** Dívida sem valor mensal fixo: só total, abatido e restante. */
export function specialDebtRemaining(debt: SpecialDebt): number {
  return Math.max(0, debt.totalCents - debt.paidCents);
}

export interface ExternalMovement {
  externalId: string;
  amountCents: number;
  description: string;
}

export interface ReconciliationResult<T extends ExternalMovement> {
  /** Movimentações novas, ainda sem categoria: fora de saldo e totais. */
  pending: T[];
  /** Movimentações já conhecidas, ignoradas para nunca contar em dobro. */
  duplicates: T[];
}

/**
 * Reconciliação idempotente: uma movimentação externa já registrada nunca
 * entra de novo, mesmo se a verificação rodar várias vezes.
 */
export function reconcile<T extends ExternalMovement>(
  knownExternalIds: ReadonlySet<string>,
  incoming: T[],
): ReconciliationResult<T> {
  const pending: T[] = [];
  const duplicates: T[] = [];
  const seen = new Set(knownExternalIds);
  for (const movement of incoming) {
    if (seen.has(movement.externalId)) {
      duplicates.push(movement);
    } else {
      seen.add(movement.externalId);
      pending.push(movement);
    }
  }
  return { pending, duplicates };
}

/**
 * Pagamento debita uma única vez: a chave de pagamento já aplicada não
 * gera um segundo débito, mesmo com transferência entre contas próprias.
 */
export function shouldApplyPayment(
  appliedPaymentKeys: ReadonlySet<string>,
  paymentKey: string,
): boolean {
  return !appliedPaymentKeys.has(paymentKey);
}

export function remainingDaysInMonth(today: Date): number {
  const lastDay = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return lastDay - today.getUTCDate() + 1;
}
