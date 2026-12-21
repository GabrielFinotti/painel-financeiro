/**
 * View (MVVM): só monta a tela a partir da ViewModel e dos componentes.
 * Nenhum estado, fetch ou regra de apresentação mora aqui.
 */
import { AllExpensesCard } from "../components/AllExpensesCard";
import { BalanceCard } from "../components/BalanceCard";
import { Card } from "../components/Card";
import { CategoryCharts } from "../components/CategoryCharts";
import { DailyGoalCard } from "../components/DailyGoalCard";
import { DonutChart } from "../components/DonutChart";
import { IntegrityNotice } from "../components/IntegrityNotice";
import { InstallmentPlansCard } from "../components/InstallmentPlansCard";
import { LatestExpensesCard } from "../components/LatestExpensesCard";
import { MonthSelector } from "../components/MonthSelector";
import { NewEntryForm } from "../components/NewEntryForm";
import { PaymentPriorityCard } from "../components/PaymentPriorityCard";
import { SpecialDebtsCard } from "../components/SpecialDebtsCard";
import { UpcomingCard } from "../components/UpcomingCard";
import type { DashboardViewModel } from "../viewmodels/useDashboardViewModel";

export function DashboardView({ vm }: { vm: DashboardViewModel }) {
  if (vm.isLoading) return <main className="p-6">Carregando…</main>;
  if (vm.error || !vm.data) return <main className="p-6">Erro ao carregar o painel.</main>;

  const data = vm.data;

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 pb-10">
      <MonthSelector
        month={vm.month}
        isCurrentMonth={vm.isCurrentMonth}
        onPrevious={vm.previousMonth}
        onNext={vm.nextMonth}
        onCurrent={vm.goToCurrentMonth}
      />

      <IntegrityNotice integrity={data.integrity} />

      <BalanceCard data={data} />

      <DailyGoalCard
        data={data}
        month={vm.month}
        daysInMonth={vm.daysInMonth}
        onToggleDayOff={vm.toggleDayOff}
      />

      <PaymentPriorityCard data={data} />

      <Card title="Balanço do mês">
        <DonutChart data={data.balanceChart} />
      </Card>

      <UpcomingCard data={data} onPay={vm.payUpcoming} />

      <LatestExpensesCard data={data} />

      <AllExpensesCard
        pageExpenses={vm.pageExpenses}
        page={vm.page}
        totalPages={vm.totalPages}
        onPageChange={vm.setPage}
      />

      <CategoryCharts data={data} />

      <InstallmentPlansCard data={data} />

      <SpecialDebtsCard data={data} />

      {!data.readOnly && (
        <NewEntryForm
          categories={data.categories}
          kind={vm.form.kind}
          onKindChange={vm.form.setKind}
          description={vm.form.description}
          onDescriptionChange={vm.form.setDescription}
          amount={vm.form.amount}
          onAmountChange={vm.form.setAmount}
          categoryId={vm.form.categoryId}
          onCategoryChange={vm.form.setCategoryId}
          onSubmit={vm.form.submit}
        />
      )}
    </main>
  );
}
