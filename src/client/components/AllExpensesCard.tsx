import type { Expense } from "../models/dashboard";
import { money } from "../utils/format";
import { Card } from "./Card";
import { Pagination } from "./Pagination";

interface AllExpensesCardProps {
  pageExpenses: Expense[];
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

/** Todas as despesas do mês, paginadas de 5 em 5. */
export function AllExpensesCard({
  pageExpenses,
  page,
  totalPages,
  onPageChange,
}: AllExpensesCardProps) {
  return (
    <Card title="Todas as despesas do mês">
      <ul className="divide-y divide-neutral-900">
        {pageExpenses.map((expense) => (
          <li key={expense.id} className="flex justify-between py-2">
            <span>{expense.description}</span>
            <span>{money(expense.amountCents)}</span>
          </li>
        ))}
      </ul>
      <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
    </Card>
  );
}
