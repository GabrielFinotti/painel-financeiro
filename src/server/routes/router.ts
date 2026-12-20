/**
 * Rotas: mapeia método + caminho para o controller responsável.
 * Fora da API, serve o build do cliente (dist/) com fallback para a SPA.
 */
import { setBalance } from "../controllers/balanceController";
import { createCommitment } from "../controllers/commitmentsController";
import { getMonth } from "../controllers/dashboardController";
import { toggleDayOff } from "../controllers/dayOffsController";
import { createEntry } from "../controllers/entriesController";
import { reconcileMovements } from "../controllers/reconciliationController";
import { json } from "../views/jsonView";

export async function routeRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/api/health") return json({ ok: true });

  if (url.pathname === "/api/month" && request.method === "GET") {
    return getMonth(url);
  }
  if (url.pathname === "/api/entries" && request.method === "POST") {
    return createEntry(request);
  }
  if (url.pathname === "/api/commitments" && request.method === "POST") {
    return createCommitment(request);
  }
  if (url.pathname === "/api/day-offs" && request.method === "POST") {
    return toggleDayOff(request);
  }
  if (url.pathname === "/api/balance" && request.method === "PUT") {
    return setBalance(request);
  }
  if (url.pathname === "/api/reconciliation" && request.method === "POST") {
    return reconcileMovements(request);
  }
  if (url.pathname.startsWith("/api/")) {
    return json({ error: "Rota não encontrada." }, 404);
  }

  const file = Bun.file(
    url.pathname === "/" ? "./dist/index.html" : `./dist${url.pathname}`,
  );
  if (await file.exists()) return new Response(file);
  return new Response(Bun.file("./dist/index.html"));
}
