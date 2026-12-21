import { describe, expect, test } from "bun:test";
import {
  carriedOccurrences,
  commitmentOccurrenceKey,
  effectivePendingCents,
  entryOccurrenceKey,
  unpaidOccurrences,
  type PendingOccurrence,
} from "../src/server/models/monthRollover";

// Dados fictícios, valores redondos.
const rent = (originMonth: string): PendingOccurrence => ({
  key: commitmentOccurrenceKey(1, originMonth),
  description: "Aluguel (fictício)",
  amountCents: 100_000,
  dueDay: 10,
  categoryId: 1,
  originMonth,
  commitmentId: 1,
});

describe("virada de mês segura", () => {
  test("conta vencida atravessa como atrasada ao lado da ocorrência nova", () => {
    const occurrences = [rent("2026-01"), rent("2026-02")];
    const carried = carriedOccurrences(occurrences, "2026-02");
    expect(carried.count).toBe(1);
    expect(carried.totalCents).toBe(100_000);
    expect(carried.items[0].originMonth).toBe("2026-01");
  });

  test("pagar a atrasada quita só aquela ocorrência, não a nova", () => {
    const occurrences = [rent("2026-01"), rent("2026-02")];
    const paid = new Set([commitmentOccurrenceKey(1, "2026-01")]);
    const unpaid = unpaidOccurrences(occurrences, paid);
    expect(unpaid).toHaveLength(1);
    expect(unpaid[0].originMonth).toBe("2026-02");
  });

  test("ocorrência duplicada pela chave entra uma vez só", () => {
    const occurrences = [rent("2026-01"), rent("2026-01")];
    expect(unpaidOccurrences(occurrences, new Set())).toHaveLength(1);
  });

  test("lançamento pendente avulso também atravessa e quita pela origem", () => {
    const bill: PendingOccurrence = {
      key: entryOccurrenceKey(7),
      description: "Conta avulsa (fictícia)",
      amountCents: 5_000,
      dueDay: 5,
      categoryId: null,
      originMonth: "2026-01",
      entryId: 7,
    };
    expect(carriedOccurrences([bill], "2026-02").totalCents).toBe(5_000);
    expect(
      unpaidOccurrences([bill], new Set([entryOccurrenceKey(7)])),
    ).toHaveLength(0);
  });

  test("com saldo âncora, carregadas contam no pendente efetivo", () => {
    expect(
      effectivePendingCents({
        ownPendingCents: 30_000,
        carriedPendingCents: 100_000,
        carriedAlreadyDiscounted: false,
      }),
    ).toBe(130_000);
  });

  test("na prévia futura, carregada já descontada não conta duas vezes", () => {
    // Abertura do mês futuro já vem do fechamento anterior, que descontou
    // os 100_000 carregados; o pendente efetivo é só o próprio do mês.
    expect(
      effectivePendingCents({
        ownPendingCents: 30_000,
        carriedPendingCents: 100_000,
        carriedAlreadyDiscounted: true,
      }),
    ).toBe(30_000);
  });
});
