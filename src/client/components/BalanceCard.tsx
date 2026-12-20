import type { Dashboard } from "../models/dashboard";
import { money } from "../utils/format";
import { Card } from "./Card";

/** Saldo do mês, pendências e fechamento estimado. */
export function BalanceCard({ data }: { data: Dashboard }) {
  return (
    <Card title="Saldo">
      <p className="text-3xl font-extrabold">{money(data.balanceCents)}</p>
      <p className="mt-1 text-sm text-neutral-400">
        Pendências: {money(data.pendingCents)} · Fechamento estimado:{" "}
        <span className={data.estimatedClosingCents < 0 ? "text-[#FF3B47]" : ""}>
          {money(data.estimatedClosingCents)}
        </span>
      </p>
      {data.readOnly && (
        <p className="mt-1 text-xs text-neutral-500">
          Mês somente leitura: projeção ou histórico.
        </p>
      )}
    </Card>
  );
}
