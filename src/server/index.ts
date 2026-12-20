/**
 * Entrypoint do servidor: aplica migrations e sobe o HTTP.
 * A lógica vive em routes/ (rotas), controllers/ (HTTP),
 * services/ (regras do painel) e models/ (dados e domínio).
 */
import { migrate } from "./models/database";
import { routeRequest } from "./routes/router";

migrate();

const port = Number(process.env.PORT ?? 3000);

Bun.serve({
  port,
  fetch: routeRequest,
});

console.log(`Painel Financeiro em http://localhost:${port}`);
