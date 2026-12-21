/** Controller (MVC): criação de lançamentos. */
import { insertEntry } from "../models/financeRepository";
import { entryInputSchema } from "../validation/schemas";
import { json } from "../views/jsonView";

export async function createEntry(request: Request): Promise<Response> {
  const input = entryInputSchema.parse(await request.json());
  if (input.kind === "income" && input.categoryId) {
    return json({ error: "Entradas não recebem categoria." }, 400);
  }
  if (input.kind === "expense" && input.reserveCents > 0) {
    return json(
      { error: "Reserva separada só existe em entrada." },
      400,
    );
  }
  const inserted = await insertEntry(input);
  return json(
    inserted[0] ?? { duplicate: true, message: "Pagamento já aplicado." },
    inserted[0] ? 201 : 200,
  );
}
