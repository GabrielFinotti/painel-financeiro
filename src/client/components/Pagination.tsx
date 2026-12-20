import { pageWindow } from "../utils/pagination";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

/** Paginação estilo sites: Anterior/Próxima e janela de até 4 números. */
export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  return (
    <>
      <nav className="mt-3 flex items-center justify-center gap-2 text-sm">
        <button
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-neutral-800 px-3 py-1 disabled:opacity-40"
        >
          Anterior
        </button>
        {pageWindow(page, totalPages).map((item, index) =>
          item === "…" ? (
            <span key={`ellipsis-${index}`} className="text-neutral-500">…</span>
          ) : (
            <button
              key={item}
              onClick={() => onPageChange(item)}
              className={`rounded-lg px-3 py-1 ${
                item === page
                  ? "bg-[#FF3B47] font-bold text-white"
                  : "border border-neutral-800"
              }`}
            >
              {item}
            </button>
          ),
        )}
        <button
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-neutral-800 px-3 py-1 disabled:opacity-40"
        >
          Próxima
        </button>
      </nav>
      <p className="mt-2 text-center text-xs text-neutral-500">
        Página {page} de {totalPages}
      </p>
    </>
  );
}
