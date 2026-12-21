/**
 * Validação de entrada da API (Zod).
 * Os controllers só recebem dados já validados por estes schemas.
 */
import { z } from "zod";

export const monthSchema = z.string().regex(/^\d{4}-\d{2}$/);
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const entryInputSchema = z.object({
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
  occurredOn: dateSchema.optional(),
  origin: z.string().min(1).optional(),
  /** Mês da ocorrência quitada, quando o pagamento é de conta atrasada. */
  originMonth: monthSchema.optional(),
  /** Lançamento pendente avulso quitado por este pagamento. */
  originEntryId: z.number().int().positive().optional(),
  /** Reserva separada da entrada. Só para entradas; fora de saldo/totais. */
  reserveCents: z.number().int().nonnegative().default(0),
});

export const commitmentInputSchema = z.object({
  kind: z.enum(["recurring", "installment", "special"]),
  description: z.string().min(1),
  amountCents: z.number().int().positive(),
  totalInstallments: z.number().int().positive().optional(),
  startMonth: monthSchema,
  dueDay: z.number().int().min(1).max(31).default(1),
  categoryId: z.number().int().optional(),
  essential: z.boolean().default(false),
});

export const dayOffInputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const balanceInputSchema = z.object({
  month: monthSchema,
  balanceCents: z.number().int(),
  /** Data da âncora; omitida, vale hoje. Futura/anterior é recusada. */
  anchoredOn: dateSchema.optional(),
});

export const reconciliationInputSchema = z.object({
  movements: z.array(
    z.object({
      externalId: z.string().min(1),
      description: z.string().min(1),
      amountCents: z.number().int(),
      month: monthSchema,
      occurredOn: dateSchema.optional(),
      origin: z.string().min(1).optional(),
    }),
  ),
});
