/**
 * Controller (MVC): reconciliação endurecida de movimentações externas.
 *
 * Entrada bruta com evidência forte (disponível já lançado + reserva,
 * fechando ao centavo) é reconhecida e fica fora de saldo e totais.
 * Sem evidência forte, vira pendência segurada fora de saldo/totais até
 * confirmação. Movimentação já conhecida nunca entra de novo.
 */
import { reconcile } from "../models/finance";
import {
  isReflectedInAnchor,
  matchGrossIncome,
} from "../models/reconciliation";
import {
  findCurrentBalanceAnchor,
  insertReconciliationItems,
  linkEntriesToExternalMovement,
  listReconciliationItems,
  listUnlinkedIncomeEntries,
  type NewReconciliationItem,
} from "../models/financeRepository";
import { reconciliationInputSchema } from "../validation/schemas";
import { json } from "../views/jsonView";

export async function reconcileMovements(request: Request): Promise<Response> {
  const input = reconciliationInputSchema.parse(await request.json());
  const known = await listReconciliationItems();
  const result = reconcile(
    new Set(known.map((row) => row.externalId)),
    input.movements,
  );
  // Mesmo identificador externo com dados divergentes não é duplicado
  // silencioso: é conflito sinalizado, sem aplicar nada.
  const knownById = new Map(known.map((row) => [row.externalId, row]));
  const conflicts = result.duplicates.filter((movement) => {
    const existing = knownById.get(movement.externalId);
    return (
      existing &&
      (existing.amountCents !== movement.amountCents ||
        (existing.occurredOn ?? undefined) !== movement.occurredOn ||
        (existing.origin ?? undefined) !== movement.origin)
    );
  });

  const candidates = (await listUnlinkedIncomeEntries()).map((entry) => ({
    id: entry.id,
    amountCents: entry.amountCents,
    reserveCents: entry.reserveCents,
    occurredOn: entry.occurredOn,
    origin: entry.origin,
    linkedExternalId: entry.reconciliationExternalId,
  }));

  const items: NewReconciliationItem[] = [];
  const details: { externalId: string; status: string; reason?: string }[] = [];
  let matched = 0;
  let pending = 0;

  for (const movement of result.pending) {
    const match = matchGrossIncome(movement, candidates);
    if (match.status === "matched") {
      const linked = await linkEntriesToExternalMovement(
        match.entryIds,
        movement.externalId,
      );
      if (linked.length === match.entryIds.length) {
        matched += 1;
        for (const candidate of candidates) {
          if (match.entryIds.includes(candidate.id)) {
            candidate.linkedExternalId = movement.externalId;
          }
        }
        items.push({
          externalId: movement.externalId,
          description: movement.description,
          amountCents: movement.amountCents,
          month: movement.month,
          status: "matched",
          occurredOn: movement.occurredOn ?? null,
          origin: movement.origin ?? null,
          matchedEntryIds: JSON.stringify(match.entryIds),
          reserveCents: match.reserveCents,
        });
        details.push({ externalId: movement.externalId, status: "matched" });
        continue;
      }
      // Vínculo parcial indica corrida/reuso: segura como pendência.
    }

    const anchor = await findCurrentBalanceAnchor(movement.month);
    const reason =
      match.status === "pending"
        ? match.reason
        : "no-exact-match";
    pending += 1;
    items.push({
      externalId: movement.externalId,
      description: movement.description,
      amountCents: movement.amountCents,
      month: movement.month,
      status: "pending",
      occurredOn: movement.occurredOn ?? null,
      origin: movement.origin ?? null,
      reason: isReflectedInAnchor(movement.occurredOn, anchor)
        ? "already-in-anchor"
        : reason,
    });
    details.push({
      externalId: movement.externalId,
      status: "pending",
      reason: items[items.length - 1].reason ?? reason,
    });
  }

  if (items.length > 0) {
    await insertReconciliationItems(items);
  }
  return json({
    matched,
    pending,
    duplicates: result.duplicates.length - conflicts.length,
    conflicts: conflicts.map((movement) => movement.externalId),
    details,
  });
}
