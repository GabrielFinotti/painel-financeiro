import type { Dashboard, UpcomingItem } from "../models/dashboard";
import { money } from "../utils/format";
import { Card } from "./Card";

interface UpcomingCardProps {
  data: Dashboard;
  onPay: (item: UpcomingItem) => void;
}

/** Vencidas e próximos vencimentos agrupados, com ação de pagar. */
export function UpcomingCard({ data, onPay }: UpcomingCardProps) {
  return (
    <Card title="Vencidas e próximos vencimentos">
      {data.upcoming.length === 0 ? (
        <p className="text-sm text-neutral-500">Nada pendente neste mês.</p>
      ) : (
        <ul className="divide-y divide-neutral-900">
          {data.upcoming.map((item) => (
            <li key={item.id} className="flex items-center justify-between py-2">
              <div>
                <p className="font-medium">{item.description}</p>
                <p className="text-xs text-neutral-500">
                  {item.category}
                  {item.dueDay ? ` · vence dia ${item.dueDay}` : ""}
                  {item.carried
                    ? ` · atrasada de ${item.originMonth}`
                    : item.overdue
                      ? " · vencida"
                      : ""}
                  {item.alreadyDiscounted
                    ? " · já descontada no saldo que vem"
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span>{money(item.amountCents)}</span>
                {!data.readOnly && (
                  <button
                    className="rounded-lg bg-[#FF3B47] px-3 py-1 text-sm font-semibold text-white"
                    onClick={() => onPay(item)}
                  >
                    Pagar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
