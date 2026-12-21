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
  /** Essencial para morar/trabalhar: sobe na prioridade de pagamento. */
  essential: integer("essential", { mode: "boolean" }).notNull().default(false),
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
  /** Data do lançamento, YYYY-MM-DD, quando registrada. */
  occurredOn: text("occurred_on"),
  /** Origem declarada da entrada, para evidência de reconciliação. */
  origin: text("origin"),
  /** Reserva separada associada à entrada. Fora de saldo e totais. */
  reserveCents: integer("reserve_cents").notNull().default(0),
  /** Movimentação externa já vinculada: impede reuso na reconciliação. */
  reconciliationExternalId: text("reconciliation_external_id").unique(),
  /** Mês da ocorrência quitada (YYYY-MM), quando pago após a virada. */
  originMonth: text("origin_month"),
  /** Lançamento pendente avulso quitado por este pagamento, se houver. */
  originEntryId: integer("origin_entry_id"),
  createdAt: text("created_at").notNull().default("(datetime('now'))"),
});

export const dayOffs = sqliteTable("day_offs", {
  date: text("date").primaryKey(), // YYYY-MM-DD
});

/**
 * Saldo informado pelo usuário: âncora datada de reconciliação, não
 * lançamento. A vigente de um mês é a âncora mais recente dele.
 */
export const balanceAnchors = sqliteTable("balance_anchors", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  month: text("month").notNull(), // YYYY-MM
  balanceCents: integer("balance_cents").notNull(),
  anchoredOn: text("anchored_on").notNull(), // YYYY-MM-DD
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
  occurredOn: text("occurred_on"),
  origin: text("origin"),
  /** IDs dos lançamentos disponíveis vinculados, JSON, quando matched. */
  matchedEntryIds: text("matched_entry_ids"),
  /** Reserva reconhecida no bruto. Fora de saldo e totais. */
  reserveCents: integer("reserve_cents").notNull().default(0),
  /** Motivo de ficar pendente, quando aplicável. */
  reason: text("reason"),
});
