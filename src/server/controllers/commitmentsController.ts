/** Controller (MVC): criação de compromissos (fixas, parceladas, especiais). */
import { insertCommitment } from "../models/financeRepository";
import { commitmentInputSchema } from "../validation/schemas";
import { json } from "../views/jsonView";

export async function createCommitment(request: Request): Promise<Response> {
  const input = commitmentInputSchema.parse(await request.json());
  const inserted = await insertCommitment(input);
  return json(inserted[0], 201);
}
