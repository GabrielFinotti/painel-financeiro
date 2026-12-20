/** Formatação de valores monetários (centavos inteiros para BRL). */

export const money = (cents: number): string =>
  (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
