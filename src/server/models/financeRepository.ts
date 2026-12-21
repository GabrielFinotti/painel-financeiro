/**
 * Model (MVC): acesso a dados sobre o Drizzle ORM.
 * Nenhuma regra de negócio ou HTTP aqui, só consultas e escritas.
 */
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "./database";
import {
  balanceAnchors,
  categories,
  commitments,
  dayOffs,
  entries,
  reconciliationItems,
  subcategories,
} from "./schema";

export type Commitment = typeof commitments.$inferSelect;
export type Entry = typeof entries.$inferSelect;
export type NewEntry = typeof entries.$inferInsert;
export type NewCommitment = typeof commitments.$inferInsert;
export type NewReconciliationItem = typeof reconciliationItems.$inferInsert;

export function listCommitments() {
  return db.select().from(commitments);
}

/** Todos os lançamentos: base para ocorrências carregadas entre meses. */
export function listAllEntries() {
  return db.select().from(entries).orderBy(asc(entries.id));
}

/** Todas as âncoras de saldo: a mais antiga marca o início do acompanhamento. */
export function listBalanceAnchors() {
  return db
    .select()
    .from(balanceAnchors)
    .orderBy(asc(balanceAnchors.month), asc(balanceAnchors.anchoredOn));
}

export function listEntriesByMonth(month: string) {
  return db
    .select()
    .from(entries)
    .where(eq(entries.month, month))
    .orderBy(desc(entries.id));
}

export function listCategories() {
  return db.select().from(categories).orderBy(asc(categories.id));
}

export function listSubcategories() {
  return db.select().from(subcategories);
}

export function listDayOffs() {
  return db.select().from(dayOffs);
}

/** Âncora vigente do mês: a mais recente registrada para ele. */
export async function findCurrentBalanceAnchor(month: string) {
  const rows = await db
    .select()
    .from(balanceAnchors)
    .where(eq(balanceAnchors.month, month))
    .orderBy(desc(balanceAnchors.anchoredOn), desc(balanceAnchors.id))
    .limit(1);
  return rows[0] ?? null;
}

export function listPaidEntriesByCommitment(commitmentId: number) {
  return db
    .select()
    .from(entries)
    .where(
      and(eq(entries.commitmentId, commitmentId), eq(entries.status, "paid")),
    );
}

/** Insere lançamento; paymentKey repetida não gera segundo débito. */
export function insertEntry(input: NewEntry) {
  return db
    .insert(entries)
    .values(input)
    .onConflictDoNothing({ target: entries.paymentKey })
    .returning();
}

export function insertCommitment(input: NewCommitment) {
  return db.insert(commitments).values(input).returning();
}

export function findDayOff(date: string) {
  return db.select().from(dayOffs).where(eq(dayOffs.date, date));
}

export function deleteDayOff(date: string) {
  return db.delete(dayOffs).where(eq(dayOffs.date, date));
}

export function insertDayOff(date: string) {
  return db.insert(dayOffs).values({ date });
}

export function insertBalanceAnchor(
  month: string,
  balanceCents: number,
  anchoredOn: string,
) {
  return db
    .insert(balanceAnchors)
    .values({ month, balanceCents, anchoredOn })
    .returning();
}

/** Entradas disponíveis pagas ainda sem vínculo externo (candidatas). */
export function listUnlinkedIncomeEntries() {
  return db
    .select()
    .from(entries)
    .where(
      and(
        eq(entries.kind, "income"),
        eq(entries.status, "paid"),
        isNull(entries.reconciliationExternalId),
      ),
    )
    .orderBy(asc(entries.id));
}

/** Vincula lançamentos disponíveis a uma movimentação externa (anti-reuso). */
export function linkEntriesToExternalMovement(
  entryIds: number[],
  externalId: string,
) {
  return db
    .update(entries)
    .set({ reconciliationExternalId: externalId })
    .where(
      and(
        inArray(entries.id, entryIds),
        isNull(entries.reconciliationExternalId),
      ),
    )
    .returning({ id: entries.id });
}

export function listReconciliationItems() {
  return db.select().from(reconciliationItems);
}

export function insertReconciliationItems(items: NewReconciliationItem[]) {
  return db.insert(reconciliationItems).values(items);
}
