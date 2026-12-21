/**
 * ViewModel (MVVM): concentra estado, chamadas à API e lógica de
 * apresentação do painel. A View só recebe dados prontos e dispara
 * as ações expostas aqui, sem conhecer fetch nem regras de tela.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { createEntry, fetchDashboard, toggleDayOff } from "../api/financeApi";
import type { EntryKind, UpcomingItem } from "../models/dashboard";
import { currentMonth, daysInMonth, shiftMonth } from "../utils/dates";

const EXPENSES_PER_PAGE = 5;

export function useDashboardViewModel() {
  const thisMonth = currentMonth();
  const [month, setMonth] = useState(thisMonth);
  const [page, setPage] = useState(1);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<EntryKind>("expense");
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["month", month],
    queryFn: () => fetchDashboard(month),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["month", month] });

  const toggleDayOffMutation = useMutation({
    mutationFn: toggleDayOff,
    onSuccess: invalidate,
  });

  const addEntryMutation = useMutation({
    mutationFn: () =>
      createEntry({
        kind,
        description,
        amountCents: Math.round(Number(amount.replace(",", ".")) * 100),
        month,
        categoryId: kind === "expense" ? categoryId : undefined,
        status: "paid",
      }),
    onSuccess: () => {
      setDescription("");
      setAmount("");
      invalidate();
    },
  });

  const payUpcomingMutation = useMutation({
    mutationFn: (item: UpcomingItem) =>
      createEntry({
        kind: "expense",
        description: item.description,
        amountCents: item.amountCents,
        month,
        dueDay: item.dueDay ?? undefined,
        commitmentId: item.commitmentId,
        status: "paid",
        // Pagamento por ocorrência: quitar a atrasada não marca a nova.
        paymentKey: `pay-${item.id}`,
        originMonth: item.originMonth,
        originEntryId: item.entryId,
      }),
    onSuccess: invalidate,
  });

  const monthDays = useMemo(() => daysInMonth(month), [month]);

  const totalPages = Math.max(
    1,
    Math.ceil((data?.expenses.length ?? 0) / EXPENSES_PER_PAGE),
  );
  const pageExpenses =
    data?.expenses.slice(
      (page - 1) * EXPENSES_PER_PAGE,
      page * EXPENSES_PER_PAGE,
    ) ?? [];

  return {
    // Estado da tela
    month,
    thisMonth,
    isCurrentMonth: month === thisMonth,
    page,
    totalPages,
    pageExpenses,
    daysInMonth: monthDays,
    // Dados da API
    data,
    isLoading,
    error,
    // Formulário de novo lançamento
    form: {
      kind,
      setKind,
      description,
      setDescription,
      amount,
      setAmount,
      categoryId,
      setCategoryId,
      submit: () => addEntryMutation.mutate(),
    },
    // Ações
    previousMonth: () => {
      setMonth(shiftMonth(month, -1));
      setPage(1);
    },
    nextMonth: () => {
      setMonth(shiftMonth(month, 1));
      setPage(1);
    },
    goToCurrentMonth: () => setMonth(thisMonth),
    setPage,
    toggleDayOff: (date: string) => toggleDayOffMutation.mutate(date),
    payUpcoming: (item: UpcomingItem) => payUpcomingMutation.mutate(item),
  };
}

export type DashboardViewModel = ReturnType<typeof useDashboardViewModel>;
