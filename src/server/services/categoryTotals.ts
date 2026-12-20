/** Agregação de valores por categoria para os gráficos Planejado/Realizado. */

export interface CategorySlice {
  name: string;
  value: number;
  color: string;
}

export function totalsByCategory(
  items: { categoryId: number | null; amountCents: number }[],
  categoryName: (id: number | null) => string,
  categoryColor: (id: number | null) => string,
): CategorySlice[] {
  const byCategory = new Map<string, CategorySlice>();
  for (const item of items) {
    const name = categoryName(item.categoryId);
    const current = byCategory.get(name) ?? {
      name,
      value: 0,
      color: categoryColor(item.categoryId),
    };
    current.value += item.amountCents;
    byCategory.set(name, current);
  }
  return [...byCategory.values()];
}
