/**
 * Model (MVC): acesso a dados sobre o Drizzle ORM.
 * Nenhuma regra de negócio ou HTTP aqui, só consultas e escritas.
 */
import { and, asc, desc, eq } from "drizzle-orm";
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

export function listBalanceAnchorsByMonth(month: string) {
  return db
    .select()
    .from(balanceAnchors)
    .where(eq(balanceAnchors.month, month));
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

export function upsertBalanceAnchor(month: string, balanceCents: number) {
  return db
    .insert(balanceAnchors)
    .values({ month, balanceCents })
    .onConflictDoUpdate({
      target: balanceAnchors.month,
      set: { balanceCents },
    });
}

export function listKnownExternalIds() {
  return db
    .select({ externalId: reconciliationItems.externalId })
    .from(reconciliationItems);
}

export function insertReconciliationItems(items: NewReconciliationItem[]) {
  return db.insert(reconciliationItems).values(items);
}
