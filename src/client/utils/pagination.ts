/** Janela de páginas com no máximo 4 números, reticências e última página. */
export function pageWindow(page: number, totalPages: number): (number | "…")[] {
  if (totalPages <= 4) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (page <= 2) return [1, 2, 3, "…", totalPages];
  if (page >= totalPages - 1) return [1, "…", totalPages - 2, totalPages - 1, totalPages];
  return [1, "…", page, page + 1, "…", totalPages];
}
