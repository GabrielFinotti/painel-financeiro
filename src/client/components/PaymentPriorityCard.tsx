import type { Dashboard } from "../models/dashboard";
import { money } from "../utils/format";
import { Card } from "./Card";

/**
 * Prioridade de pagamento: ordem sugerida pela consequência de atrasar,
 * com quanto o saldo alcança e quanto falta para cada conta.
 */
export function PaymentPriorityCard({ data }: { data: Dashboard }) {
  const priority = data.paymentPriority;
  return (
    <Card title="Prioridade de pagamento">
      {priority.items.length === 0 ? (
        <p className="text-sm text-neutral-500">
          Nenhuma pendência para priorizar.
        </p>
      ) : (
        <>
          <p className="text-sm text-neutral-400">
            O saldo alcança {priority.coveredCount} de{" "}
            {priority.items.length} conta(s)
            {priority.shortfallTotalCents > 0
              ? ` · faltam ${money(priority.shortfallTotalCents)} para cobrir tudo`
              : " · tudo coberto"}
            .
          </p>
          <ol className="mt-2 divide-y divide-neutral-900">
            {priority.items.map((item) => (
              <li
                key={item.key}
                className="flex items-center justify-between py-2"
              >
                <div>
                  <p className="font-medium">
                    {item.rank}. {item.description}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {item.tierLabel} · {item.reason}
                    {item.coveredByBalance
                      ? " · alcançada pelo saldo"
                      : ` · faltam ${money(item.shortfallToCoverCents)} para alcançar`}
                  </p>
                </div>
                <span>{money(item.amountCents)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </Card>
  );
}
