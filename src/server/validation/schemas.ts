/**
 * Validação de entrada da API (Zod).
 * Os controllers só recebem dados já validados por estes schemas.
 */
import { z } from "zod";

export const monthSchema = z.string().regex(/^\d{4}-\d{2}$/);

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
});

export const commitmentInputSchema = z.object({
  kind: z.enum(["recurring", "installment", "special"]),
  description: z.string().min(1),
  amountCents: z.number().int().positive(),
  totalInstallments: z.number().int().positive().optional(),
  startMonth: monthSchema,
  dueDay: z.number().int().min(1).max(31).default(1),
  categoryId: z.number().int().optional(),
});

export const dayOffInputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const balanceInputSchema = z.object({
  month: monthSchema,
  balanceCents: z.number().int(),
});

export const reconciliationInputSchema = z.object({
  movements: z.array(
    z.object({
      externalId: z.string().min(1),
      description: z.string().min(1),
      amountCents: z.number().int(),
      month: monthSchema,
    }),
  ),
});
