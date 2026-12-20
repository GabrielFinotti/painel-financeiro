/** Controller (MVC): recebe HTTP, chama o service e devolve a view JSON. */
import { getDashboard } from "../services/dashboardService";
import { currentMonth } from "../utils/month";
import { monthSchema } from "../validation/schemas";
import { json } from "../views/jsonView";

export async function getMonth(url: URL): Promise<Response> {
  const month = monthSchema.parse(url.searchParams.get("month") ?? currentMonth());
  return json(await getDashboard(month));
}
