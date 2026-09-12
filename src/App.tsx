import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { Dashboard } from './pages/Dashboard';
import { DataCatalog } from './pages/DataCatalog';
import { DatasetDetail } from './pages/DatasetDetail';
import { DataQuality } from './pages/DataQuality';
import { AIInsights } from './pages/AIInsights';
import { AIChat } from './pages/AIChat';
import { ExecutiveSummary } from './pages/ExecutiveSummary';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="catalog" element={<DataCatalog />} />
          <Route path="catalog/:id" element={<DatasetDetail />} />
          <Route path="quality" element={<DataQuality />} />
          <Route path="ai-insights" element={<AIInsights />} />
          <Route path="ai-chat" element={<AIChat />} />
          <Route path="executive" element={<ExecutiveSummary />} />
          {/* Eski menü yolları → katalog */}
          <Route path="policies" element={<Navigate to="/catalog" replace />} />
          <Route path="glossary" element={<Navigate to="/catalog" replace />} />
          <Route path="lineage" element={<Navigate to="/catalog" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
