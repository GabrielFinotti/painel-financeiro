/**
 * Reconciliação endurecida (regras puras, valores em centavos inteiros).
 *
 * Princípio central: uma movimentação externa só é reconhecida
 * automaticamente com evidência forte e determinística. Sem isso, ela fica
 * como pendência segurada, fora de saldo, entradas, balanço e meta, até o
 * usuário confirmar. Nunca aplicar ou categorizar no chute.
 */

/** Janela padrão, em dias, entre a movimentação externa e o lançamento. */
export const RECONCILIATION_WINDOW_DAYS = 3;

/** Lançamento de entrada disponível já registrado manualmente. */
export interface AvailableEntry {
  id: number;
  /** Valor disponível lançado (já sem a reserva), em centavos. */
  amountCents: number;
  /** Reserva separada associada a esta entrada, em centavos. Fora de tudo. */
  reserveCents: number;
  /** Data do lançamento, YYYY-MM-DD. */
  occurredOn?: string | null;
  /** Origem declarada (ex.: nome da conta/fonte), quando registrada. */
  origin?: string | null;
  /** Movimentação externa já vinculada, se houver. Impede reuso. */
  linkedExternalId?: string | null;
}

/** Movimentação externa importada (ex.: extrato), ainda não aplicada. */
export interface GrossMovement {
  externalId: string;
  /** Valor bruto importado, em centavos. Positivo para entrada. */
  amountCents: number;
  occurredOn?: string | null;
  origin?: string | null;
}

export type GrossMatch =
  | {
      status: "matched";
      entryIds: number[];
      availableCents: number;
      reserveCents: number;
    }
  | {
      status: "pending";
      reason:
        | "not-positive"
        | "missing-date"
        | "no-exact-match"
        | "ambiguous"
        | "too-many-candidates";
    };

function parseDate(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const time = Date.UTC(year, month - 1, day);
  const date = new Date(time);
  // Rejeita datas inexistentes que o Date.UTC normalizaria (ex.: 2026-02-31).
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return time;
}

export function isValidDate(value: string): boolean {
  return parseDate(value) !== null;
}

function daysBetween(a: string, b: string): number | null {
  const ta = parseDate(a);
  const tb = parseDate(b);
  if (ta === null || tb === null) return null;
  return Math.abs(Math.round((ta - tb) / 86_400_000));
}

function normalizeOrigin(origin: string): string {
  return origin.trim().toLowerCase();
}

/**
 * Reconhece uma entrada bruta como soma exata de valores disponíveis já
 * lançados (inclusive em partes) mais as reservas separadas associadas.
 *
 * Evidência forte exigida, tudo ao mesmo tempo:
 * - soma (disponível + reserva) fechando ao centavo com o bruto;
 * - datas próximas (janela simétrica: o bruto pode vir antes ou depois
 *   do lançamento disponível dividido);
 * - mesma origem, quando a movimentação declara origem;
 * - nenhum lançamento já vinculado a outra movimentação (sem reuso);
 * - solução única: se houver mais de uma combinação, é ambíguo e não
 *   reconcilia.
 */
export function matchGrossIncome(
  movement: GrossMovement,
  entries: AvailableEntry[],
  windowDays: number = RECONCILIATION_WINDOW_DAYS,
): GrossMatch {
  if (movement.amountCents <= 0) {
    return { status: "pending", reason: "not-positive" };
  }
  if (!movement.occurredOn || !isValidDate(movement.occurredOn)) {
    return { status: "pending", reason: "missing-date" };
  }

  const candidates = entries.filter((entry) => {
    if (entry.linkedExternalId) return false;
    if (entry.amountCents <= 0 || entry.reserveCents < 0) return false;
    if (!entry.occurredOn) return false;
    const distance = daysBetween(movement.occurredOn as string, entry.occurredOn);
    if (distance === null || distance > windowDays) return false;
    if (movement.origin) {
      if (!entry.origin) return false;
      if (normalizeOrigin(entry.origin) !== normalizeOrigin(movement.origin)) {
        return false;
      }
    }
    return entry.amountCents + entry.reserveCents <= movement.amountCents;
  });

  // Teto de candidatos: acima dele, segura em vez de arriscar busca
  // exponencial ou match frágil.
  if (candidates.length > 25) {
    return { status: "pending", reason: "too-many-candidates" };
  }

  // Busca determinística de subconjuntos somando o bruto, parando na
  // segunda solução: uma solução reconcilia, duas significam ambiguidade.
  const solutions: AvailableEntry[][] = [];
  const sorted = [...candidates].sort((a, b) => a.id - b.id);
  let nodes = 0;
  let budgetExceeded = false;
  const search = (index: number, remaining: number, chosen: AvailableEntry[]) => {
    if (solutions.length >= 2 || budgetExceeded) return;
    nodes += 1;
    if (nodes > 200_000) {
      budgetExceeded = true;
      return;
    }
    if (remaining === 0) {
      if (chosen.length > 0) solutions.push([...chosen]);
      return;
    }
    if (index >= sorted.length || remaining < 0) return;
    const entry = sorted[index];
    chosen.push(entry);
    search(index + 1, remaining - (entry.amountCents + entry.reserveCents), chosen);
    chosen.pop();
    search(index + 1, remaining, chosen);
  };
  search(0, movement.amountCents, []);

  if (budgetExceeded) {
    return { status: "pending", reason: "too-many-candidates" };
  }
  if (solutions.length === 0) {
    return { status: "pending", reason: "no-exact-match" };
  }
  if (solutions.length > 1) {
    return { status: "pending", reason: "ambiguous" };
  }
  const [solution] = solutions;
  return {
    status: "matched",
    entryIds: solution.map((entry) => entry.id),
    availableCents: solution.reduce((sum, e) => sum + e.amountCents, 0),
    reserveCents: solution.reduce((sum, e) => sum + e.reserveCents, 0),
  };
}

/** Âncora de saldo vigente: saldo informado pelo usuário em uma data. */
export interface BalanceAnchor {
  month: string; // YYYY-MM
  balanceCents: number;
  anchoredOn: string; // YYYY-MM-DD
}

export type AnchorValidation =
  | { ok: true }
  | { ok: false; error: string };

/**
 * Protege a âncora vigente: uma âncora futura ou anterior/igual à vigente
 * é recusada, para o saldo informado nunca regredir nem projetar o futuro.
 */
export function validateBalanceAnchor(input: {
  anchoredOn: string;
  today: string;
  currentAnchoredOn?: string | null;
}): AnchorValidation {
  if (!isValidDate(input.anchoredOn)) {
    return { ok: false, error: "Data da âncora inválida; use YYYY-MM-DD." };
  }
  if (input.anchoredOn > input.today) {
    return {
      ok: false,
      error:
        "Âncora de saldo não pode ser futura. Informe o saldo de hoje ou de uma data passada.",
    };
  }
  if (input.currentAnchoredOn && input.anchoredOn <= input.currentAnchoredOn) {
    return {
      ok: false,
      error: `Já existe uma âncora vigente de ${input.currentAnchoredOn}. Uma nova âncora precisa ser posterior a ela.`,
    };
  }
  return { ok: true };
}

/**
 * Movimentação anterior ou do mesmo dia da âncora já está refletida no
 * saldo informado: reaplicá-la contaria o valor em dobro.
 */
export function isReflectedInAnchor(
  movementOccurredOn: string | null | undefined,
  anchor: BalanceAnchor | null | undefined,
): boolean {
  if (!movementOccurredOn || !anchor) return false;
  if (!isValidDate(movementOccurredOn) || !isValidDate(anchor.anchoredOn)) {
    return false;
  }
  return movementOccurredOn <= anchor.anchoredOn;
}

export interface ClosingTotals {
  balanceCents: number;
  incomeCents: number;
  paidExpensesCents: number;
  pendingCents: number;
  estimatedClosingCents: number;
  /** Soma dos itens de vencidas/próximos exibidos. */
  upcomingCents: number;
  /** Soma do gráfico Planejado por categoria. */
  plannedByCategoryCents: number;
  /** Soma do gráfico Realizado por categoria. */
  realizedByCategoryCents: number;
  /** Soma das fatias do balanço (entradas + saídas). */
  balanceChartCents: number;
}

export interface IntegrityReport {
  ok: boolean;
  issues: string[];
}

/**
 * Invariantes de fechamento: saldo, entradas, saídas e pendentes precisam
 * ser consistentes entre si e com as seções exibidas. Divergência é
 * sinalizada em vez de publicar número errado em silêncio; quando está
 * consistente, nada é bloqueado.
 */
export function checkClosingInvariants(totals: ClosingTotals): IntegrityReport {
  const issues: string[] = [];
  const expectedClosing = totals.balanceCents - totals.pendingCents;
  if (totals.estimatedClosingCents !== expectedClosing) {
    issues.push(
      "Fechamento estimado diverge de saldo menos pendências.",
    );
  }
  if (totals.upcomingCents !== totals.pendingCents) {
    issues.push("Vencidas e próximos divergem do total pendente.");
  }
  if (totals.plannedByCategoryCents !== totals.pendingCents) {
    issues.push("Planejado por categoria diverge do total pendente.");
  }
  if (totals.realizedByCategoryCents !== totals.paidExpensesCents) {
    issues.push("Realizado por categoria diverge das saídas pagas.");
  }
  if (
    totals.balanceChartCents !==
    totals.incomeCents + totals.paidExpensesCents
  ) {
    issues.push("Balanço diverge de entradas mais saídas pagas.");
  }
  return { ok: issues.length === 0, issues };
}
