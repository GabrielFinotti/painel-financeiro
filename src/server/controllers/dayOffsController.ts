/** Controller (MVC): marca e desmarca folga de um dia. */
import {
  deleteDayOff,
  findDayOff,
  insertDayOff,
} from "../models/financeRepository";
import { dayOffInputSchema } from "../validation/schemas";
import { json } from "../views/jsonView";

export async function toggleDayOff(request: Request): Promise<Response> {
  const { date } = dayOffInputSchema.parse(await request.json());
  const existing = await findDayOff(date);
  if (existing.length > 0) {
    await deleteDayOff(date);
    return json({ date, dayOff: false });
  }
  await insertDayOff(date);
  return json({ date, dayOff: true });
}
