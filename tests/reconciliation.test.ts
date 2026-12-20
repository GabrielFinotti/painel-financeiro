import { describe, expect, test } from "bun:test";
import {
  checkClosingInvariants,
  isReflectedInAnchor,
  matchGrossIncome,
  validateBalanceAnchor,
  type AvailableEntry,
} from "../src/server/models/reconciliation";

/**
 * Casos fictícios com valores redondos, reproduzindo o padrão
 * bruto = disponível já lançado + reserva separada.
 */
const entry = (partial: Partial<AvailableEntry>): AvailableEntry => ({
  id: 1,
  amountCents: 10_000,
  reserveCents: 0,
  occurredOn: "2026-01-10",
  origin: "conta-principal",
  linkedExternalId: null,
  ...partial,
});

describe("entrada bruta = disponível + reserva", () => {
  test("reconhece bruto fechando com disponível em partes mais reservas", () => {
    const result = matchGrossIncome(
      {
        externalId: "ext-1",
        amountCents: 40_000,
        occurredOn: "2026-01-10",
        origin: "conta-principal",
      },
      [
        entry({ id: 1, amountCents: 15_000, reserveCents: 5_000 }),
        entry({ id: 2, amountCents: 15_000, reserveCents: 5_000 }),
        entry({ id: 3, amountCents: 9_000, reserveCents: 0 }),
      ],
    );
    expect(result).toEqual({
      status: "matched",
      entryIds: [1, 2],
      availableCents: 30_000,
      reserveCents: 10_000,
    });
  });

  test("bruto antes do disponível dividido, dentro da janela, reconhece", () => {
    const result = matchGrossIncome(
      {
        externalId: "ext-2",
        amountCents: 20_000,
        occurredOn: "2026-01-08",
        origin: "conta-principal",
      },
      [
        entry({ id: 1, amountCents: 8_000, reserveCents: 2_000, occurredOn: "2026-01-10" }),
        entry({ id: 2, amountCents: 8_000, reserveCents: 2_000, occurredOn: "2026-01-11" }),
      ],
    );
    expect(result.status).toBe("matched");
  });

  test("evidência que não fecha ao centavo vira pendência segurada", () => {
    const result = matchGrossIncome(
      {
        externalId: "ext-3",
        amountCents: 20_001,
        occurredOn: "2026-01-10",
        origin: "conta-principal",
      },
      [entry({ id: 1, amountCents: 15_000, reserveCents: 5_000 })],
    );
    expect(result).toEqual({ status: "pending", reason: "no-exact-match" });
  });

  test("disponível já vinculado não é reutilizado", () => {
    const result = matchGrossIncome(
      {
        externalId: "ext-4",
        amountCents: 20_000,
        occurredOn: "2026-01-10",
        origin: "conta-principal",
      },
      [
        entry({
          id: 1,
          amountCents: 15_000,
          reserveCents: 5_000,
          linkedExternalId: "ext-anterior",
        }),
      ],
    );
    expect(result).toEqual({ status: "pending", reason: "no-exact-match" });
  });

  test("duas combinações possíveis são ambíguas e não reconciliam", () => {
    const result = matchGrossIncome(
      {
        externalId: "ext-5",
        amountCents: 20_000,
        occurredOn: "2026-01-10",
        origin: "conta-principal",
      },
      [
        entry({ id: 1, amountCents: 20_000 }),
        entry({ id: 2, amountCents: 10_000 }),
        entry({ id: 3, amountCents: 10_000 }),
      ],
    );
    expect(result).toEqual({ status: "pending", reason: "ambiguous" });
  });

  test("fora da janela de datas não reconcilia", () => {
    const result = matchGrossIncome(
      {
        externalId: "ext-6",
        amountCents: 20_000,
        occurredOn: "2026-01-10",
        origin: "conta-principal",
      },
      [
        entry({
          id: 1,
          amountCents: 15_000,
          reserveCents: 5_000,
          occurredOn: "2026-01-20",
        }),
      ],
    );
    expect(result).toEqual({ status: "pending", reason: "no-exact-match" });
  });

  test("origem diferente não reconcilia; mesma origem, sim", () => {
    const movement = {
      externalId: "ext-7",
      amountCents: 20_000,
      occurredOn: "2026-01-10",
      origin: "conta-principal",
    };
    const otherOrigin = entry({
      id: 1,
      amountCents: 15_000,
      reserveCents: 5_000,
      origin: "outra-conta",
    });
    expect(matchGrossIncome(movement, [otherOrigin]).status).toBe("pending");
    expect(
      matchGrossIncome(movement, [{ ...otherOrigin, origin: "Conta-Principal" }])
        .status,
    ).toBe("matched");
  });

  test("sem data ou valor não positivo fica pendente", () => {
    expect(
      matchGrossIncome({ externalId: "ext-8", amountCents: 20_000 }, [
        entry({ id: 1, amountCents: 20_000 }),
      ]),
    ).toEqual({ status: "pending", reason: "missing-date" });
    expect(
      matchGrossIncome(
        { externalId: "ext-9", amountCents: -5_000, occurredOn: "2026-01-10" },
        [entry({ id: 1, amountCents: 20_000 })],
      ),
    ).toEqual({ status: "pending", reason: "not-positive" });
  });
});

describe("âncoras de saldo protegidas", () => {
  test("âncora futura é recusada com orientação", () => {
    const result = validateBalanceAnchor({
      anchoredOn: "2026-01-15",
      today: "2026-01-10",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("futura");
  });

  test("âncora anterior ou igual à vigente é recusada", () => {
    for (const anchoredOn of ["2026-01-05", "2026-01-08"]) {
      const result = validateBalanceAnchor({
        anchoredOn,
        today: "2026-01-10",
        currentAnchoredOn: "2026-01-08",
      });
      expect(result.ok).toBe(false);
    }
    expect(
      validateBalanceAnchor({
        anchoredOn: "2026-01-09",
        today: "2026-01-10",
        currentAnchoredOn: "2026-01-08",
      }),
    ).toEqual({ ok: true });
  });

  test("movimentação até a data da âncora já está refletida nela", () => {
    const anchor = {
      month: "2026-01",
      balanceCents: 50_000,
      anchoredOn: "2026-01-10",
    };
    expect(isReflectedInAnchor("2026-01-09", anchor)).toBe(true);
    expect(isReflectedInAnchor("2026-01-10", anchor)).toBe(true);
    expect(isReflectedInAnchor("2026-01-11", anchor)).toBe(false);
    expect(isReflectedInAnchor(null, anchor)).toBe(false);
  });
});

describe("invariantes de fechamento", () => {
  const consistent = {
    balanceCents: 50_000,
    incomeCents: 80_000,
    paidExpensesCents: 40_000,
    pendingCents: 30_000,
    estimatedClosingCents: 20_000,
    upcomingCents: 30_000,
    plannedByCategoryCents: 30_000,
    realizedByCategoryCents: 40_000,
    balanceChartCents: 120_000,
  };

  test("caso consistente passa sem bloquear", () => {
    expect(checkClosingInvariants(consistent)).toEqual({
      ok: true,
      issues: [],
    });
  });

  test("divergências são sinalizadas", () => {
    const report = checkClosingInvariants({
      ...consistent,
      estimatedClosingCents: 25_000,
      upcomingCents: 31_000,
      balanceChartCents: 121_000,
    });
    expect(report.ok).toBe(false);
    expect(report.issues).toHaveLength(3);
  });
});
