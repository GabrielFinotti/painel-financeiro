/**
 * Regras puras da prioridade de pagamento.
 *
 * Quando o saldo não cobre todas as pendências, a ordem sugerida segue a
 * consequência de atrasar: primeiro o que já venceu (incluindo o que
 * atravessou a virada de mês), depois o essencial para morar, trabalhar
 * ou manter proteção ativa, e por fim o restante por vencimento. Cada
 * item mostra quanto o saldo alcança nessa ordem e quanto falta para
 * cobri-lo.
 */

export interface PriorityCandidate {
  key: string;
  description: string;
  amountCents: number;
  dueDay: number | null;
  originMonth: string;
  /** Já vencida no mês exibido ou carregada de mês anterior. */
  overdue: boolean;
  /** Essencial para morar, trabalhar ou manter proteção ativa. */
  essential: boolean;
}

export interface PaymentPriorityItem extends PriorityCandidate {
  rank: number;
  tierLabel: "Vencida" | "Essencial" | "Demais";
  reason: string;
  /** Soma acumulada até este item, na ordem sugerida. */
  cumulativeCents: number;
  /** O saldo atual alcança este item seguindo a ordem. */
  coveredByBalance: boolean;
  /** Quanto falta, além do saldo, para alcançar este item. */
  shortfallToCoverCents: number;
}

export interface PaymentPriority {
  balanceCents: number;
  items: PaymentPriorityItem[];
  coveredCount: number;
  coveredTotalCents: number;
  /** Quanto falta para cobrir todas as pendências da lista. */
  shortfallTotalCents: number;
}

function tier(candidate: PriorityCandidate): number {
  if (candidate.overdue) return 0;
  if (candidate.essential) return 1;
  return 2;
}

const TIER_LABELS = ["Vencida", "Essencial", "Demais"] as const;
const TIER_REASONS = [
  "já vencida: atraso costuma gerar juros e consequências maiores",
  "essencial para morar, trabalhar ou manter a proteção ativa",
  "ordenada pelo vencimento dentro do mês",
] as const;

export function paymentPriority(
  candidates: PriorityCandidate[],
  balanceCents: number,
): PaymentPriority {
  const ordered = [...candidates].sort(
    (a, b) =>
      tier(a) - tier(b) ||
      a.originMonth.localeCompare(b.originMonth) ||
      (a.dueDay ?? 99) - (b.dueDay ?? 99) ||
      b.amountCents - a.amountCents ||
      a.key.localeCompare(b.key),
  );

  let cumulativeCents = 0;
  const items = ordered.map((candidate, index) => {
    cumulativeCents += candidate.amountCents;
    const t = tier(candidate);
    return {
      ...candidate,
      rank: index + 1,
      tierLabel: TIER_LABELS[t],
      reason: TIER_REASONS[t],
      cumulativeCents,
      coveredByBalance: cumulativeCents <= balanceCents,
      shortfallToCoverCents: Math.max(0, cumulativeCents - balanceCents),
    };
  });

  const covered = items.filter((item) => item.coveredByBalance);
  return {
    balanceCents,
    items,
    coveredCount: covered.length,
    coveredTotalCents: covered.reduce((sum, item) => sum + item.amountCents, 0),
    shortfallTotalCents: Math.max(0, cumulativeCents - balanceCents),
  };
}
