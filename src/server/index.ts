import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, migrate } from "../db";
import {
  balanceAnchors,
  categories,
  commitments,
  dayOffs,
  entries,
  reconciliationItems,
  subcategories,
} from "../db/schema";
import {
  addMonths,
  chainMonths,
  dailyGoal,
  installmentOccurrence,
  monthDiff,
  reconcile,
  remainingDaysInMonth,
  specialDebtRemaining,
} from "../domain/finance";

migrate();

const monthSchema = z.string().regex(/^\d{4}-\d{2}$/);

function currentMonth(now = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

type Commitment = typeof commitments.$inferSelect;
type Entry = typeof entries.$inferSelect;

/** Ocorrência planejada de um compromisso em um mês. */
function commitmentOccurrence(commitment: Commitment, month: string) {
  if (!commitment.active) return null;
  if (commitment.kind === "recurring") {
    if (monthDiff(commitment.startMonth, month) < 0) return null;
    return { amountCents: commitment.amountCents, label: commitment.description };
  }
  if (commitment.kind === "installment" && commitment.totalInstallments) {
    const occurrence = installmentOccurrence(
      {
        totalInstallments: commitment.totalInstallments,
        installmentCents: commitment.amountCents,
        startMonth: commitment.startMonth,
      },
      month,
    );
    if (!occurrence) return null;
    return {
      amountCents: occurrence.amountCents,
      label: `${commitment.description} (${occurrence.number}/${commitment.totalInstallments})`,
      installment: occurrence,
    };
  }
  return null; // special: sem valor mensal fixo, entra só quando pago/planejado
}

async function monthData(month: string) {
  const [allCommitments, monthEntries, allCategories, allSubcategories, offs, anchor] =
    await Promise.all([
      db.select().from(commitments),
      db.select().from(entries).where(eq(entries.month, month)).orderBy(desc(entries.id)),
      db.select().from(categories).orderBy(asc(categories.id)),
      db.select().from(subcategories),
      db.select().from(dayOffs),
      db.select().from(balanceAnchors).where(eq(balanceAnchors.month, month)),
    ]);

  const paidCommitmentIds = new Set(
    monthEntries
      .filter((e) => e.commitmentId && e.status === "paid")
      .map((e) => e.commitmentId as number),
  );

  const plannedFromCommitments = allCommitments
    .map((commitment) => {
      const occurrence = commitmentOccurrence(commitment, month);
      if (!occurrence || paidCommitmentIds.has(commitment.id)) return null;
      return {
        id: `commitment-${commitment.id}`,
        description: occurrence.label,
        amountCents: occurrence.amountCents,
        dueDay: commitment.dueDay,
        categoryId: commitment.categoryId,
        commitmentId: commitment.id,
        installment: "installment" in occurrence ? occurrence.installment : undefined,
      };
    })
    .filter(Boolean);

  const pendingEntries = monthEntries.filter(
    (e) => e.kind === "expense" && e.status === "pending",
  );
  const paidExpenses = monthEntries.filter(
    (e) => e.kind === "expense" && e.status === "paid",
  );
  const income = monthEntries.filter((e) => e.kind === "income");

  const pendingCents =
    plannedFromCommitments.reduce((sum, item) => sum + (item?.amountCents ?? 0), 0) +
    pendingEntries.reduce((sum, e) => sum + e.amountCents, 0);

  return {
    allCommitments,
    monthEntries,
    allCategories,
    allSubcategories,
    offs,
    anchor: anchor[0],
    plannedFromCommitments,
    pendingEntries,
    paidExpenses,
    income,
    pendingCents,
  };
}

async function dashboard(month: string) {
  const now = new Date();
  const thisMonth = currentMonth(now);
  const data = await monthData(month);
  const isCurrent = month === thisMonth;

  // Saldo: âncora informada do mês, ou fechamento encadeado do mês anterior.
  let balanceCents = data.anchor?.balanceCents ?? 0;
  if (!data.anchor && month !== thisMonth) {
    const previous = await monthData(addMonths(month, -1));
    const previousAnchor = previous.anchor?.balanceCents ?? 0;
    balanceCents = chainMonths(previousAnchor, [
      { month: addMonths(month, -1), pendingCents: previous.pendingCents },
    ])[0].closingCents;
  }

  const monthOffs = data.offs.filter((o) => o.date.startsWith(month));
  const remaining = isCurrent
    ? remainingDaysInMonth(now)
    : month > thisMonth
      ? 30
      : 0;
  const futureOffs = isCurrent
    ? monthOffs.filter((o) => o.date >= now.toISOString().slice(0, 10)).length
    : monthOffs.length;

  const goal = dailyGoal({
    pendingCents: data.pendingCents,
    balanceCents,
    remainingDays: remaining,
    dayOffs: futureOffs,
  });

  const categoryName = (id: number | null) =>
    data.allCategories.find((c) => c.id === id)?.name ?? "Outros";
  const categoryColor = (id: number | null) =>
    data.allCategories.find((c) => c.id === id)?.color ?? "#9A9A9A";

  const plannedByCategory = new Map<string, { name: string; value: number; color: string }>();
  const addPlanned = (categoryId: number | null, amount: number) => {
    const name = categoryName(categoryId);
    const current = plannedByCategory.get(name) ?? {
      name,
      value: 0,
      color: categoryColor(categoryId),
    };
    current.value += amount;
    plannedByCategory.set(name, current);
  };
  data.plannedFromCommitments.forEach((item) =>
    addPlanned(item?.categoryId ?? null, item?.amountCents ?? 0),
  );
  data.pendingEntries.forEach((e) => addPlanned(e.categoryId, e.amountCents));

  const realizedByCategory = new Map<string, { name: string; value: number; color: string }>();
  data.paidExpenses.forEach((e) => {
    const name = categoryName(e.categoryId);
    const current = realizedByCategory.get(name) ?? {
      name,
      value: 0,
      color: categoryColor(e.categoryId),
    };
    current.value += e.amountCents;
    realizedByCategory.set(name, current);
  });

  const specialDebts = await Promise.all(
    data.allCommitments
      .filter((c) => c.kind === "special" && c.active)
      .map(async (commitment) => {
        const payments = await db
          .select()
          .from(entries)
          .where(
            and(
              eq(entries.commitmentId, commitment.id),
              eq(entries.status, "paid"),
            ),
          );
        const paidCents = payments.reduce((sum, e) => sum + e.amountCents, 0);
        return {
          id: commitment.id,
          description: commitment.description,
          totalCents: commitment.amountCents,
          paidCents,
          remainingCents: specialDebtRemaining({
            totalCents: commitment.amountCents,
            paidCents,
          }),
        };
      }),
  );

  const installmentPlans = data.allCommitments
    .filter((c) => c.kind === "installment" && c.active && c.totalInstallments)
    .map((commitment) => {
      const occurrence = installmentOccurrence(
        {
          totalInstallments: commitment.totalInstallments as number,
          installmentCents: commitment.amountCents,
          startMonth: commitment.startMonth,
        },
        month,
      );
      return {
        id: commitment.id,
        description: commitment.description,
        totalInstallments: commitment.totalInstallments,
        installmentCents: commitment.amountCents,
        current: occurrence?.number ?? null,
        paidBeforeCents: occurrence?.paidBeforeCents ?? 0,
        remainingAfterCents: occurrence?.remainingAfterCents ?? 0,
      };
    });

  return {
    month,
    isCurrent,
    readOnly: !isCurrent,
    balanceCents,
    pendingCents: data.pendingCents,
    estimatedClosingCents: balanceCents - data.pendingCents,
    goal,
    dayOffs: monthOffs.map((o) => o.date),
    upcoming: [
      ...data.plannedFromCommitments.map((item) => ({
        id: item?.id,
        description: item?.description,
        amountCents: item?.amountCents,
        dueDay: item?.dueDay,
        category: categoryName(item?.categoryId ?? null),
        commitmentId: item?.commitmentId,
      })),
      ...data.pendingEntries.map((e: Entry) => ({
        id: `entry-${e.id}`,
        description: e.description,
        amountCents: e.amountCents,
        dueDay: e.dueDay,
        category: categoryName(e.categoryId),
        entryId: e.id,
      })),
    ].sort((a, b) => (a.dueDay ?? 99) - (b.dueDay ?? 99)),
    expenses: data.monthEntries
      .filter((e) => e.kind === "expense")
      .map((e) => ({
        id: e.id,
        description: e.description,
        amountCents: e.amountCents,
        status: e.status,
        category: categoryName(e.categoryId),
        dueDay: e.dueDay,
      })),
    balanceChart: [
      {
        name: "Entradas",
        value: data.income.reduce((sum, e) => sum + e.amountCents, 0),
        color: "#7EE8A2",
      },
      {
        name: "Saídas",
        value: data.paidExpenses.reduce((sum, e) => sum + e.amountCents, 0),
        color: "#FF3B47",
      },
    ],
    plannedByCategory: [...plannedByCategory.values()],
    realizedByCategory: [...realizedByCategory.values()],
    installmentPlans,
    specialDebts,
    categories: data.allCategories,
    subcategories: data.allSubcategories,
  };
}

const entryInput = z.object({
  kind: z.enum(["income", "expense"]),
  description: z.string().min(1),
  amountCents: z.number().int().positive(),
  month: monthSchema,
  dueDay: z.number().int().min(1).max(31).optional(),
  categoryId: z.number().int().optional(),
  subcategoryId: z.number().int().optional(),
  commitmentId: z.number().int().optional(),
  status: z.enum(["pending", "paid"]).default("paid"),
  paymentKey: z.string().min(1).optional(),
});

const commitmentInput = z.object({
  kind: z.enum(["recurring", "installment", "special"]),
  description: z.string().min(1),
  amountCents: z.number().int().positive(),
  totalInstallments: z.number().int().positive().optional(),
  startMonth: monthSchema,
  dueDay: z.number().int().min(1).max(31).default(1),
  categoryId: z.number().int().optional(),
});

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

const port = Number(process.env.PORT ?? 3000);

Bun.serve({
  port,
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") return json({ ok: true });

    if (url.pathname === "/api/month" && request.method === "GET") {
      const month = monthSchema.parse(
        url.searchParams.get("month") ?? currentMonth(),
      );
      return json(await dashboard(month));
    }

    if (url.pathname === "/api/entries" && request.method === "POST") {
      const input = entryInput.parse(await request.json());
      if (input.kind === "income" && input.categoryId) {
        return json({ error: "Entradas não recebem categoria." }, 400);
      }
      const inserted = await db
        .insert(entries)
        .values(input)
        .onConflictDoNothing({ target: entries.paymentKey })
        .returning();
      return json(
        inserted[0] ?? { duplicate: true, message: "Pagamento já aplicado." },
        inserted[0] ? 201 : 200,
      );
    }

    if (url.pathname === "/api/commitments" && request.method === "POST") {
      const input = commitmentInput.parse(await request.json());
      const inserted = await db.insert(commitments).values(input).returning();
      return json(inserted[0], 201);
    }

    if (url.pathname === "/api/day-offs" && request.method === "POST") {
      const { date } = z
        .object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
        .parse(await request.json());
      const existing = await db
        .select()
        .from(dayOffs)
        .where(eq(dayOffs.date, date));
      if (existing.length > 0) {
        await db.delete(dayOffs).where(eq(dayOffs.date, date));
        return json({ date, dayOff: false });
      }
      await db.insert(dayOffs).values({ date });
      return json({ date, dayOff: true });
    }

    if (url.pathname === "/api/balance" && request.method === "PUT") {
      const input = z
        .object({ month: monthSchema, balanceCents: z.number().int() })
        .parse(await request.json());
      await db
        .insert(balanceAnchors)
        .values(input)
        .onConflictDoUpdate({
          target: balanceAnchors.month,
          set: { balanceCents: input.balanceCents },
        });
      return json(input);
    }

    if (url.pathname === "/api/reconciliation" && request.method === "POST") {
      const input = z
        .object({
          movements: z.array(
            z.object({
              externalId: z.string().min(1),
              description: z.string().min(1),
              amountCents: z.number().int(),
              month: monthSchema,
            }),
          ),
        })
        .parse(await request.json());
      const known = await db
        .select({ externalId: reconciliationItems.externalId })
        .from(reconciliationItems);
      const result = reconcile(
        new Set(known.map((row) => row.externalId)),
        input.movements,
      );
      if (result.pending.length > 0) {
        await db.insert(reconciliationItems).values(result.pending);
      }
      return json({
        pending: result.pending.length,
        duplicates: result.duplicates.length,
      });
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "Rota não encontrada." }, 404);
    }

    const file = Bun.file(
      url.pathname === "/" ? "./dist/index.html" : `./dist${url.pathname}`,
    );
    if (await file.exists()) return new Response(file);
    return new Response(Bun.file("./dist/index.html"));
  },
});

console.log(`Painel Financeiro em http://localhost:${port}`);
