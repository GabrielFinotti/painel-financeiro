import type { Dashboard } from "../models/dashboard";
import { Card } from "./Card";
import { DonutChart } from "./DonutChart";

/** Gastos por categoria em pizza: Planejado e Realizado, sem comparativo. */
export function CategoryCharts({ data }: { data: Dashboard }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card title="Gastos por categoria · Planejado">
        <DonutChart data={data.plannedByCategory} />
      </Card>
      <Card title="Gastos por categoria · Realizado">
        <DonutChart data={data.realizedByCategory} />
      </Card>
    </div>
  );
}
