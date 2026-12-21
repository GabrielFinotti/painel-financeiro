/**
 * Seed de demonstração com dados claramente fictícios.
 * Rode apenas em um banco de teste: bun run db:seed
 */
import { db, migrate } from "../src/server/models/database";
import {
  balanceAnchors,
  categories,
  commitments,
  entries,
} from "../src/server/models/schema";
import { addMonths } from "../src/server/models/finance";

migrate();

const now = new Date();
const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;

const allCategories = await db.select().from(categories);
const byName = (name: string) =>
  allCategories.find((category) => category.name === name)?.id;

await db
  .insert(balanceAnchors)
  .values({
    month,
    balanceCents: 50_000,
    anchoredOn: now.toISOString().slice(0, 10),
  })
  .onConflictDoNothing();

await db.insert(commitments).values([
  {
    kind: "recurring",
    description: "Aluguel (demonstração)",
    amountCents: 120_000,
    startMonth: month,
    dueDay: 10,
    essential: true,
    categoryId: byName("Moradia"),
  },
  {
    kind: "recurring",
    description: "Internet (demonstração)",
    amountCents: 10_000,
    startMonth: month,
    dueDay: 20,
    essential: true,
    categoryId: byName("Assinaturas"),
  },
  {
    kind: "installment",
    description: "Equipamento (demonstração)",
    amountCents: 20_000,
    totalInstallments: 6,
    startMonth: addMonths(month, -1),
    dueDay: 15,
    categoryId: byName("Compras"),
  },
  {
    kind: "special",
    description: "Dívida especial (demonstração)",
    amountCents: 100_000,
    startMonth: month,
    dueDay: 1,
    categoryId: byName("Outros"),
  },
]);

await db.insert(entries).values([
  {
    kind: "income",
    description: "Entrada de demonstração",
    amountCents: 80_000,
    month,
    status: "paid",
  },
  {
    kind: "expense",
    description: "Mercado (demonstração)",
    amountCents: 25_000,
    month,
    status: "paid",
    categoryId: byName("Alimentação"),
  },
  {
    kind: "expense",
    description: "Combustível (demonstração)",
    amountCents: 15_000,
    month,
    status: "paid",
    categoryId: byName("Transporte"),
  },
]);

console.log("Dados de demonstração inseridos.");
