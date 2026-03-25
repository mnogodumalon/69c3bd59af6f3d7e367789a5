import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import KategorienPage from '@/pages/KategorienPage';
import LieferantenPage from '@/pages/LieferantenPage';
import BudgetplanungPage from '@/pages/BudgetplanungPage';
import BuchungenPage from '@/pages/BuchungenPage';

export default function App() {
  return (
    <HashRouter>
      <ActionsProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DashboardOverview />} />
            <Route path="kategorien" element={<KategorienPage />} />
            <Route path="lieferanten" element={<LieferantenPage />} />
            <Route path="budgetplanung" element={<BudgetplanungPage />} />
            <Route path="buchungen" element={<BuchungenPage />} />
            <Route path="admin" element={<AdminPage />} />
          </Route>
        </Routes>
      </ActionsProvider>
    </HashRouter>
  );
}
