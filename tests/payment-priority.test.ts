import { describe, expect, test } from "bun:test";
import {
  paymentPriority,
  type PriorityCandidate,
} from "../src/server/models/paymentPriority";

// Dados fictícios, valores redondos.
const candidate = (
  partial: Partial<PriorityCandidate> & { key: string },
): PriorityCandidate => ({
  description: partial.key,
  amountCents: 10_000,
  dueDay: 10,
  originMonth: "2026-02",
  overdue: false,
  essential: false,
  ...partial,
});

describe("prioridade de pagamento", () => {
  test("ordena vencida, essencial e demais pela consequência de atrasar", () => {
    const priority = paymentPriority(
      [
        candidate({ key: "lazer", dueDay: 5 }),
        candidate({ key: "internet", essential: true, dueDay: 20 }),
        candidate({
          key: "financiamento",
          overdue: true,
          originMonth: "2026-01",
          dueDay: 10,
        }),
        candidate({ key: "familia", dueDay: 28 }),
      ],
      0,
    );
    expect(priority.items.map((i) => i.key)).toEqual([
      "financiamento",
      "internet",
      "lazer",
      "familia",
    ]);
    expect(priority.items.map((i) => i.tierLabel)).toEqual([
      "Vencida",
      "Essencial",
      "Demais",
      "Demais",
    ]);
  });

  test("mostra cobertura do saldo e falta para cada conta", () => {
    const priority = paymentPriority(
      [
        candidate({ key: "a", overdue: true, amountCents: 60_000 }),
        candidate({ key: "b", essential: true, amountCents: 10_000 }),
        candidate({ key: "c", amountCents: 40_000 }),
      ],
      55_000,
    );
    // Saldo não alcança nem a primeira: faltam 5_000 só para ela.
    expect(priority.coveredCount).toBe(0);
    expect(priority.items[0].shortfallToCoverCents).toBe(5_000);
    expect(priority.items[1].shortfallToCoverCents).toBe(15_000);
    expect(priority.shortfallTotalCents).toBe(55_000);
  });

  test("saldo suficiente cobre tudo e zera a falta", () => {
    const priority = paymentPriority(
      [
        candidate({ key: "a", amountCents: 10_000 }),
        candidate({ key: "b", amountCents: 20_000, dueDay: 20 }),
      ],
      50_000,
    );
    expect(priority.coveredCount).toBe(2);
    expect(priority.coveredTotalCents).toBe(30_000);
    expect(priority.shortfallTotalCents).toBe(0);
    expect(priority.items.every((i) => i.coveredByBalance)).toBe(true);
  });

  test("saldo negativo não cobre nada e a falta inclui o rombo", () => {
    const priority = paymentPriority(
      [candidate({ key: "a", amountCents: 10_000 })],
      -5_000,
    );
    expect(priority.coveredCount).toBe(0);
    expect(priority.shortfallTotalCents).toBe(15_000);
  });
});
