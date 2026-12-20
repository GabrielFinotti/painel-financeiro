/**
 * Raiz do cliente: liga a ViewModel à View (MVVM).
 * Estado e lógica ficam em viewmodels/, a tela em views/ e components/.
 */
import { DashboardView } from "./views/DashboardView";
import { useDashboardViewModel } from "./viewmodels/useDashboardViewModel";

export function App() {
  const vm = useDashboardViewModel();
  return <DashboardView vm={vm} />;
}
