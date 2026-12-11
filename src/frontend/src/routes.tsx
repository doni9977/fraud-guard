import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AnalyzePage } from './pages/AnalyzePage';
import { ApiDocsPage } from './pages/ApiDocsPage';
import { HistoryPage } from './pages/HistoryPage';
import { NotFound } from './pages/NotFound';
import { OverviewPage } from './pages/OverviewPage';
import { ResultPage } from './pages/ResultPage';
import { SettingsPage } from './pages/SettingsPage';
import { SourcesPage } from './pages/SourcesPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<OverviewPage />} />
        <Route path="analyze" element={<AnalyzePage />} />
        <Route path="result/:id" element={<ResultPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="sources" element={<SourcesPage />} />
        <Route path="api-docs" element={<ApiDocsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
