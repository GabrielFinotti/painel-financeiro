/** Controller (MVC): âncora datada de saldo informado do mês. */
import { validateBalanceAnchor } from "../models/reconciliation";
import {
  findCurrentBalanceAnchor,
  insertBalanceAnchor,
} from "../models/financeRepository";
import { balanceInputSchema } from "../validation/schemas";
import { json } from "../views/jsonView";

export async function setBalance(request: Request): Promise<Response> {
  const input = balanceInputSchema.parse(await request.json());
  const today = new Date().toISOString().slice(0, 10);
  const anchoredOn = input.anchoredOn ?? today;
  const current = await findCurrentBalanceAnchor(input.month);
  const validation = validateBalanceAnchor({
    anchoredOn,
    today,
    currentAnchoredOn: current?.anchoredOn,
  });
  if (!validation.ok) {
    return json({ error: validation.error }, 400);
  }
  const [anchor] = await insertBalanceAnchor(
    input.month,
    input.balanceCents,
    anchoredOn,
  );
  return json({
    month: anchor.month,
    balanceCents: anchor.balanceCents,
    anchoredOn: anchor.anchoredOn,
  });
}
