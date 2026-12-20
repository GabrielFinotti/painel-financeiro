import type { Dashboard } from "../models/dashboard";
import { money } from "../utils/format";
import { Card } from "./Card";

/** Parceladas: parcela atual/total, valor, pago antes e falta depois. */
export function InstallmentPlansCard({ data }: { data: Dashboard }) {
  return (
    <Card title="Parceladas">
      {data.installmentPlans.length === 0 ? (
        <p className="text-sm text-neutral-500">Nenhum parcelamento ativo.</p>
      ) : (
        <ul className="divide-y divide-neutral-900">
          {data.installmentPlans.map((plan) => (
            <li key={plan.id} className="py-2">
              <div className="flex justify-between">
                <span className="font-medium">{plan.description}</span>
                <span>
                  {plan.current ?? "-"}/{plan.totalInstallments} ·{" "}
                  {money(plan.installmentCents)}
                </span>
              </div>
              <p className="text-xs text-neutral-500">
                Pago antes: {money(plan.paidBeforeCents)} · Falta depois:{" "}
                {money(plan.remainingAfterCents)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
