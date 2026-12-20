import { monthLabel } from "../utils/dates";

interface MonthSelectorProps {
  month: string;
  isCurrentMonth: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onCurrent: () => void;
}

/** Seletor de mês do topo: setas de navegação e atalho para o mês atual. */
export function MonthSelector({
  month,
  isCurrentMonth,
  onPrevious,
  onNext,
  onCurrent,
}: MonthSelectorProps) {
  return (
    <header className="flex items-center justify-between pt-2">
      <button
        className="rounded-lg border border-neutral-800 px-3 py-1.5"
        onClick={onPrevious}
        aria-label="Mês anterior"
      >
        ←
      </button>
      <div className="text-center">
        <h1 className="text-lg font-bold capitalize">{monthLabel(month)}</h1>
        {!isCurrentMonth && (
          <button className="text-xs text-[#FF3B47]" onClick={onCurrent}>
            voltar ao mês atual
          </button>
        )}
      </div>
      <button
        className="rounded-lg border border-neutral-800 px-3 py-1.5"
        onClick={onNext}
        aria-label="Próximo mês"
      >
        →
      </button>
    </header>
  );
}
