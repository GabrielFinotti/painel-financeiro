/**
 * Model (MVVM): tipos e entidades do domínio financeiro no cliente.
 * Espelham o contrato JSON da API; valores monetários em centavos.
 */

export type EntryKind = "income" | "expense";

export interface ChartSlice {
  name: string;
  value: number;
  color: string;
}

export interface DailyGoal {
  missingCents: number;
  workableDays: number;
  goalPerDayCents: number;
}

export interface UpcomingItem {
  id: string;
  description: string;
  amountCents: number;
  dueDay: number | null;
  category: string;
  commitmentId?: number;
  entryId?: number;
  /** Mês em que a ocorrência venceu (YYYY-MM). */
  originMonth: string;
  /** Carregada de um mês anterior pela virada de mês. */
  carried: boolean;
  overdue: boolean;
  /** Na prévia futura, já descontada no saldo que vem do mês anterior. */
  alreadyDiscounted: boolean;
  installmentNumber?: number;
  totalInstallments?: number;
}

export interface PaymentPriorityItem {
  key: string;
  description: string;
  amountCents: number;
  dueDay: number | null;
  originMonth: string;
  overdue: boolean;
  essential: boolean;
  rank: number;
  tierLabel: "Vencida" | "Essencial" | "Demais";
  reason: string;
  cumulativeCents: number;
  coveredByBalance: boolean;
  shortfallToCoverCents: number;
}

export interface PaymentPriority {
  balanceCents: number;
  items: PaymentPriorityItem[];
  coveredCount: number;
  coveredTotalCents: number;
  shortfallTotalCents: number;
}

export interface Expense {
  id: number;
  description: string;
  amountCents: number;
  status: "pending" | "paid";
  category: string;
  dueDay: number | null;
}

export interface InstallmentPlan {
  id: number;
  description: string;
  totalInstallments: number;
  installmentCents: number;
  current: number | null;
  paidBeforeCents: number;
  remainingAfterCents: number;
}

export interface SpecialDebt {
  id: number;
  description: string;
  totalCents: number;
  paidCents: number;
  remainingCents: number;
}

export interface Category {
  id: number;
  name: string;
  color: string;
}

export interface Dashboard {
  month: string;
  isCurrent: boolean;
  readOnly: boolean;
  balanceCents: number;
  pendingCents: number;
  ownPendingCents: number;
  carriedPendingCents: number;
  carriedAlreadyDiscounted: boolean;
  carriedOverdue: {
    count: number;
    totalCents: number;
    items: UpcomingItem[];
  };
  estimatedClosingCents: number;
  goal: DailyGoal;
  paymentPriority: PaymentPriority;
  dayOffs: string[];
  upcoming: UpcomingItem[];
  expenses: Expense[];
  balanceChart: ChartSlice[];
  plannedByCategory: ChartSlice[];
  realizedByCategory: ChartSlice[];
  integrity?: { ok: boolean; issues: string[] };
  installmentPlans: InstallmentPlan[];
  specialDebts: SpecialDebt[];
  categories: Category[];
}
