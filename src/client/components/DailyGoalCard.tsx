import type { Dashboard } from "../models/dashboard";
import { money } from "../utils/format";
import { Card } from "./Card";

interface DailyGoalCardProps {
  data: Dashboard;
  month: string;
  daysInMonth: number;
  onToggleDayOff: (date: string) => void;
}

/** Meta única por dia do mês, com calendário de folgas marcáveis. */
export function DailyGoalCard({
  data,
  month,
  daysInMonth,
  onToggleDayOff,
}: DailyGoalCardProps) {
  return (
    <Card title="Meta por dia do mês">
      <p className="text-3xl font-extrabold text-[#FF3B47]">
        {money(data.goal.goalPerDayCents)}
        <span className="text-base font-medium text-neutral-400"> / dia</span>
      </p>
      <p className="mt-1 text-sm text-neutral-400">
        Faltam {money(data.goal.missingCents)} em {data.goal.workableDays}{" "}
        dias trabalháveis. Toque em um dia para marcar folga.
      </p>
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const date = `${month}-${String(day).padStart(2, "0")}`;
          const isOff = data.dayOffs.includes(date);
          return (
            <button
              key={date}
              disabled={data.readOnly}
              onClick={() => onToggleDayOff(date)}
              className={`rounded-lg py-1.5 text-sm ${
                isOff
                  ? "bg-[#FF3B47] font-bold text-white"
                  : "border border-neutral-800 text-neutral-300"
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
