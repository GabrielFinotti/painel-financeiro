import { describe, expect, test } from "bun:test";
import {
  chainMonths,
  dailyGoal,
  installmentOccurrence,
  reconcile,
  shouldApplyPayment,
  specialDebtRemaining,
} from "../src/server/models/finance";

describe("meta por dia do mês", () => {
  test("divide o que falta pelos dias restantes", () => {
    const goal = dailyGoal({
      pendingCents: 130_000,
      balanceCents: 50_000,
      remainingDays: 16,
      dayOffs: 0,
    });
    expect(goal.missingCents).toBe(80_000);
    expect(goal.workableDays).toBe(16);
    expect(goal.goalPerDayCents).toBe(5_000);
  });

  test("folga marcada redistribui a meta entre os dias restantes", () => {
    const goal = dailyGoal({
      pendingCents: 120_000,
      balanceCents: 0,
      remainingDays: 13,
      dayOffs: 1,
    });
    expect(goal.workableDays).toBe(12);
    expect(goal.goalPerDayCents).toBe(10_000);
  });

  test("saldo maior que as pendências zera a meta", () => {
    const goal = dailyGoal({
      pendingCents: 10_000,
      balanceCents: 25_000,
      remainingDays: 10,
      dayOffs: 0,
    });
    expect(goal.missingCents).toBe(0);
    expect(goal.goalPerDayCents).toBe(0);
  });
});

describe("saldo encadeado entre meses", () => {
  test("fechamento vira abertura do mês seguinte, inclusive negativo", () => {
    const months = chainMonths(20_000, [
      { month: "2026-01", pendingCents: 50_000 },
      { month: "2026-02", pendingCents: 30_000 },
      { month: "2026-03", pendingCents: 10_000 },
    ]);
    expect(months[0].closingCents).toBe(-30_000);
    expect(months[1].openingCents).toBe(-30_000);
    expect(months[1].closingCents).toBe(-60_000);
    expect(months[2].openingCents).toBe(-60_000);
  });
});

describe("parcelas", () => {
  const plan = {
    totalInstallments: 6,
    installmentCents: 20_000,
    startMonth: "2026-01",
  };

  test("ocorrência dentro do período informa atual, pago e falta", () => {
    const occurrence = installmentOccurrence(plan, "2026-03");
    expect(occurrence).toEqual({
      number: 3,
      amountCents: 20_000,
      paidBeforeCents: 40_000,
      remainingAfterCents: 60_000,
    });
  });

  test("fora do período não gera ocorrência", () => {
    expect(installmentOccurrence(plan, "2025-12")).toBeNull();
    expect(installmentOccurrence(plan, "2026-07")).toBeNull();
  });
});

describe("dívida especial sem valor fixo", () => {
  test("restante é total menos abatido, nunca negativo", () => {
    expect(specialDebtRemaining({ totalCents: 100_000, paidCents: 40_000 })).toBe(60_000);
    expect(specialDebtRemaining({ totalCents: 100_000, paidCents: 120_000 })).toBe(0);
  });
});

describe("reconciliação sem dupla contagem", () => {
  test("movimentação já conhecida não entra de novo", () => {
    const known = new Set(["ext-1"]);
    const result = reconcile(known, [
      { externalId: "ext-1", amountCents: -5_000, description: "Compra" },
      { externalId: "ext-2", amountCents: -3_000, description: "Outra compra" },
      { externalId: "ext-2", amountCents: -3_000, description: "Outra compra" },
    ]);
    expect(result.pending.map((m) => m.externalId)).toEqual(["ext-2"]);
    expect(result.duplicates).toHaveLength(2);
  });

  test("pagamento já aplicado não debita segunda vez", () => {
    const applied = new Set(["pagamento-1"]);
    expect(shouldApplyPayment(applied, "pagamento-1")).toBe(false);
    expect(shouldApplyPayment(applied, "pagamento-2")).toBe(true);
  });
});
