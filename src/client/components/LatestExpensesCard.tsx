import type { Dashboard } from "../models/dashboard";
import { money } from "../utils/format";
import { Card } from "./Card";

/** As 5 despesas mais recentes do mês, sem paginação. */
export function LatestExpensesCard({ data }: { data: Dashboard }) {
  return (
    <Card title="Últimas despesas">
      <ul className="divide-y divide-neutral-900">
        {data.expenses.slice(0, 5).map((expense) => (
          <li key={expense.id} className="flex justify-between py-2">
            <span>
              {expense.description}
              <span className="ml-2 text-xs text-neutral-500">
                {expense.category} · {expense.status === "paid" ? "pago" : "pendente"}
              </span>
            </span>
            <span>{money(expense.amountCents)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
