import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { ChartSlice } from "../models/dashboard";
import { money } from "../utils/format";

/** Gráfico de rosca com legenda de valores. */
export function DonutChart({ data }: { data: ChartSlice[] }) {
  const visible = data.filter((slice) => slice.value > 0);
  if (visible.length === 0) {
    return <p className="text-sm text-neutral-500">Sem dados neste mês.</p>;
  }
  return (
    <div>
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie data={visible} dataKey="value" innerRadius={45} outerRadius={75}>
            {visible.map((slice) => (
              <Cell key={slice.name} fill={slice.color} />
            ))}
          </Pie>
          <Tooltip formatter={(value: number) => money(value)} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="space-y-1 text-sm">
        {visible.map((slice) => (
          <li key={slice.name} className="flex justify-between">
            <span>
              <span
                className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: slice.color }}
              />
              {slice.name}
            </span>
            <span>{money(slice.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
