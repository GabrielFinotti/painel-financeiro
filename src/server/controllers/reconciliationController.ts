/** Controller (MVC): reconciliação de movimentações externas sem dupla contagem. */
import { reconcile } from "../models/finance";
import {
  insertReconciliationItems,
  listKnownExternalIds,
} from "../models/financeRepository";
import { reconciliationInputSchema } from "../validation/schemas";
import { json } from "../views/jsonView";

export async function reconcileMovements(request: Request): Promise<Response> {
  const input = reconciliationInputSchema.parse(await request.json());
  const known = await listKnownExternalIds();
  const result = reconcile(
    new Set(known.map((row) => row.externalId)),
    input.movements,
  );
  if (result.pending.length > 0) {
    await insertReconciliationItems(result.pending);
  }
  return json({
    pending: result.pending.length,
    duplicates: result.duplicates.length,
  });
}
