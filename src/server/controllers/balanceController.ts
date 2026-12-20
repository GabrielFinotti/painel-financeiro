/** Controller (MVC): âncora de saldo informado do mês. */
import { upsertBalanceAnchor } from "../models/financeRepository";
import { balanceInputSchema } from "../validation/schemas";
import { json } from "../views/jsonView";

export async function setBalance(request: Request): Promise<Response> {
  const input = balanceInputSchema.parse(await request.json());
  await upsertBalanceAnchor(input.month, input.balanceCents);
  return json(input);
}
