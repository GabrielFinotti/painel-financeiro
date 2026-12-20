import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  color: text("color").notNull().default("#FF3B47"),
});

export const subcategories = sqliteTable("subcategories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id),
  name: text("name").notNull(),
});

/** Contas fixas, parcelamentos e dívidas especiais. */
export const commitments = sqliteTable("commitments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", { enum: ["recurring", "installment", "special"] }).notNull(),
  description: text("description").notNull(),
  categoryId: integer("category_id").references(() => categories.id),
  subcategoryId: integer("subcategory_id").references(() => subcategories.id),
  /** Valor mensal (recurring/installment) ou total da dívida (special). */
  amountCents: integer("amount_cents").notNull(),
  totalInstallments: integer("total_installments"),
  startMonth: text("start_month").notNull(), // YYYY-MM
  dueDay: integer("due_day").notNull().default(1),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

/** Lançamentos realizados ou planejados de um mês. */
export const entries = sqliteTable("entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", { enum: ["income", "expense"] }).notNull(),
  description: text("description").notNull(),
  amountCents: integer("amount_cents").notNull(),
  month: text("month").notNull(), // YYYY-MM
  dueDay: integer("due_day"),
  categoryId: integer("category_id").references(() => categories.id),
  subcategoryId: integer("subcategory_id").references(() => subcategories.id),
  commitmentId: integer("commitment_id").references(() => commitments.id),
  status: text("status", { enum: ["pending", "paid"] })
    .notNull()
    .default("pending"),
  /** Chave idempotente do pagamento: garante débito único. */
  paymentKey: text("payment_key").unique(),
  createdAt: text("created_at").notNull().default("(datetime('now'))"),
});

export const dayOffs = sqliteTable("day_offs", {
  date: text("date").primaryKey(), // YYYY-MM-DD
});

/** Saldo informado pelo usuário: âncora de reconciliação, não lançamento. */
export const balanceAnchors = sqliteTable("balance_anchors", {
  month: text("month").primaryKey(), // YYYY-MM
  balanceCents: integer("balance_cents").notNull(),
});

/** Movimentações externas aguardando confirmação de categoria. */
export const reconciliationItems = sqliteTable("reconciliation_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  externalId: text("external_id").notNull().unique(),
  description: text("description").notNull(),
  amountCents: integer("amount_cents").notNull(),
  month: text("month").notNull(),
  status: text("status", { enum: ["pending", "matched", "ignored"] })
    .notNull()
    .default("pending"),
});
