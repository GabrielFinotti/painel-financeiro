/**
 * Regras puras da virada de mês segura.
 *
 * Uma ocorrência pendente é identificada pela origem (compromisso ou
 * lançamento) mais o mês em que ela venceu. Conta vencida e não paga
 * atravessa para os meses seguintes como atrasada, ao lado da ocorrência
 * nova daquele mês, e entra uma única vez em pendente, estimado e meta.
 * Pagar uma ocorrência atrasada quita só aquela ocorrência.
 */

export interface PendingOccurrence {
  /** Identidade estável da ocorrência: origem + mês de origem. */
  key: string;
  description: string;
  amountCents: number;
  dueDay: number | null;
  categoryId: number | null;
  /** Mês em que a ocorrência venceu (YYYY-MM). */
  originMonth: string;
  commitmentId?: number;
  entryId?: number;
  installmentNumber?: number;
  totalInstallments?: number;
  /** Essencial para morar, trabalhar ou manter proteção ativa. */
  essential?: boolean;
}

/** Chave de uma ocorrência de compromisso em um mês de origem. */
export function commitmentOccurrenceKey(
  commitmentId: number,
  originMonth: string,
): string {
  return `commitment-${commitmentId}@${originMonth}`;
}

/** Chave de um lançamento pendente avulso. */
export function entryOccurrenceKey(entryId: number): string {
  return `entry-${entryId}`;
}

/**
 * Remove ocorrências já pagas e duplicadas pela chave. O pagamento é por
 * ocorrência: pagar a atrasada de um mês não quita a ocorrência nova do
 * mês seguinte, porque as chaves são diferentes.
 */
export function unpaidOccurrences(
  occurrences: PendingOccurrence[],
  paidKeys: ReadonlySet<string>,
): PendingOccurrence[] {
  const seen = new Set<string>();
  const result: PendingOccurrence[] = [];
  for (const occurrence of occurrences) {
    if (paidKeys.has(occurrence.key) || seen.has(occurrence.key)) continue;
    seen.add(occurrence.key);
    result.push(occurrence);
  }
  return result;
}

export interface CarriedSummary {
  count: number;
  totalCents: number;
  items: PendingOccurrence[];
}

/** Ocorrências carregadas de meses anteriores ao mês exibido. */
export function carriedOccurrences(
  occurrences: PendingOccurrence[],
  displayedMonth: string,
): CarriedSummary {
  const items = occurrences.filter((o) => o.originMonth < displayedMonth);
  return {
    count: items.length,
    totalCents: items.reduce((sum, o) => sum + o.amountCents, 0),
    items,
  };
}

/**
 * Pendente efetivo do mês exibido.
 *
 * Com saldo âncora (dinheiro real informado), as carregadas ainda precisam
 * ser pagas e contam no pendente. Na prévia de mês futuro, o saldo de
 * abertura já vem do fechamento estimado anterior, que já descontou as
 * carregadas: contá-las de novo seria dupla contagem, então só as
 * ocorrências próprias do mês entram.
 */
export function effectivePendingCents(input: {
  ownPendingCents: number;
  carriedPendingCents: number;
  carriedAlreadyDiscounted: boolean;
}): number {
  return input.carriedAlreadyDiscounted
    ? input.ownPendingCents
    : input.ownPendingCents + input.carriedPendingCents;
}
