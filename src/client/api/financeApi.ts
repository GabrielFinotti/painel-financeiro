/**
 * Cliente HTTP da API do Painel Financeiro.
 * Toda chamada de rede do front-end passa por aqui; a ViewModel
 * não monta fetch na mão.
 */
import type { Dashboard, EntryKind } from "../models/dashboard";

export interface NewEntryInput {
  kind: EntryKind;
  description: string;
  amountCents: number;
  month: string;
  dueDay?: number;
  categoryId?: number;
  commitmentId?: number;
  status: "pending" | "paid";
  paymentKey?: string;
  originMonth?: string;
  originEntryId?: number;
}

export async function fetchDashboard(month: string): Promise<Dashboard> {
  const response = await fetch(`/api/month?month=${month}`);
  if (!response.ok) throw new Error("Falha ao carregar o mês.");
  return response.json();
}

export function toggleDayOff(date: string): Promise<Response> {
  return fetch("/api/day-offs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date }),
  });
}

export function createEntry(input: NewEntryInput): Promise<Response> {
  return fetch("/api/entries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}
