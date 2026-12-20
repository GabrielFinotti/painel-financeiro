import type { Category, EntryKind } from "../models/dashboard";
import { Card } from "./Card";

interface NewEntryFormProps {
  categories: Category[];
  kind: EntryKind;
  onKindChange: (kind: EntryKind) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  amount: string;
  onAmountChange: (value: string) => void;
  categoryId: number | undefined;
  onCategoryChange: (categoryId: number | undefined) => void;
  onSubmit: () => void;
}

/** Formulário de novo lançamento. Entradas não recebem categoria. */
export function NewEntryForm({
  categories,
  kind,
  onKindChange,
  description,
  onDescriptionChange,
  amount,
  onAmountChange,
  categoryId,
  onCategoryChange,
  onSubmit,
}: NewEntryFormProps) {
  return (
    <Card title="Novo lançamento">
      <form
        className="grid gap-2 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <select
          value={kind}
          onChange={(event) => onKindChange(event.target.value as EntryKind)}
          className="rounded-lg border border-neutral-800 bg-black px-3 py-2"
        >
          <option value="expense">Despesa</option>
          <option value="income">Entrada</option>
        </select>
        <input
          required
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          placeholder="Descrição"
          className="rounded-lg border border-neutral-800 bg-black px-3 py-2"
        />
        <input
          required
          inputMode="decimal"
          value={amount}
          onChange={(event) => onAmountChange(event.target.value)}
          placeholder="Valor (ex.: 50,00)"
          className="rounded-lg border border-neutral-800 bg-black px-3 py-2"
        />
        {kind === "expense" && (
          <select
            value={categoryId ?? ""}
            onChange={(event) =>
              onCategoryChange(event.target.value ? Number(event.target.value) : undefined)
            }
            className="rounded-lg border border-neutral-800 bg-black px-3 py-2"
          >
            <option value="">Categoria</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        )}
        <button
          type="submit"
          className="rounded-lg bg-[#FF3B47] px-4 py-2 font-semibold text-white sm:col-span-2"
        >
          Lançar
        </button>
      </form>
    </Card>
  );
}
