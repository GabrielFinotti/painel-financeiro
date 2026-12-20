import type { Dashboard } from "../models/dashboard";
import { money } from "../utils/format";
import { Card } from "./Card";

/** Pagamento especial: dívida sem valor fixo, com total, abatido e restante. */
export function SpecialDebtsCard({ data }: { data: Dashboard }) {
  if (data.specialDebts.length === 0) return null;
  return (
    <Card title="Pagamento especial">
      <ul className="divide-y divide-neutral-900">
        {data.specialDebts.map((debt) => (
          <li key={debt.id} className="py-2">
            <div className="flex justify-between">
              <span className="font-medium">{debt.description}</span>
              <span>falta {money(debt.remainingCents)}</span>
            </div>
            <p className="text-xs text-neutral-500">
              Total {money(debt.totalCents)} · abatido {money(debt.paidCents)}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
