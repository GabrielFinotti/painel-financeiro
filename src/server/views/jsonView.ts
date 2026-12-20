/**
 * View (MVC): no back-end a "view" é a resposta JSON da API.
 * Centraliza a serialização para os controllers não montarem Response na mão.
 */
export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}
