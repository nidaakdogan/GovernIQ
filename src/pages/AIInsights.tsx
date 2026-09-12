import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Database, X } from 'lucide-react';
import { useCatalogModel } from '../hooks/useCatalogModel';
import type { AIInsight, InsightSeverity } from '../types';
import {
  severityAccent,
  severityLabel,
  priorityBadgeClass,
  riskBadgeClass,
} from '../utils/helpers';

const severityFilters: { id: 'all' | InsightSeverity; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'critical', label: 'Kritik' },
  { id: 'warning', label: 'Uyarı' },
  { id: 'info', label: 'Bilgi' },
  { id: 'success', label: 'Fırsat' },
];

export function AIInsights() {
  const navigate = useNavigate();
  const { consistentAiInsights: aiInsights } = useCatalogModel();
  const [severityFilter, setSeverityFilter] = useState<'all' | InsightSeverity>('all');
  const [selected, setSelected] = useState<AIInsight | null>(null);

  const filtered = useMemo(() => {
    const list = severityFilter === 'all' ? aiInsights : aiInsights.filter((i) => i.severity === severityFilter);
    return [...list].sort((a, b) => {
      const order: Record<InsightSeverity, number> = {
        critical: 0,
        warning: 1,
        info: 2,
        success: 3,
      };
      return order[a.severity] - order[b.severity];
    });
  }, [severityFilter, aiInsights]);

  const stats = useMemo(() => {
    const critical = aiInsights.filter((i) => i.severity === 'critical').length;
    const warning = aiInsights.filter((i) => i.severity === 'warning').length;
    const highPriority = aiInsights.filter(
      (i) => i.priority === 'Yüksek' || i.priority === 'Kritik',
    ).length;
    return {
      total: aiInsights.length,
      critical,
      warning,
      highPriority,
    };
  }, [aiInsights]);

  return (
    <div className="ai-hub-page ai-ops-page">
      <div className="ai-ops-kpi-row">
        <div
          className="kpi-card kpi-card-hero kpi-card-compact quality-kpi-plain ai-ops-kpi"
          style={{ ['--kpi-accent' as string]: '#0078d4' }}
        >
          <div className="kpi-label">Aktif Öneri</div>
          <div className="kpi-value">{stats.total}</div>
        </div>
        <div
          className="kpi-card kpi-card-hero kpi-card-compact quality-kpi-plain ai-ops-kpi"
          style={{ ['--kpi-accent' as string]: '#c42b32' }}
        >
          <div className="kpi-label">Kritik Bulgu</div>
          <div className="kpi-value">{stats.critical}</div>
        </div>
        <div
          className="kpi-card kpi-card-hero kpi-card-compact quality-kpi-plain ai-ops-kpi"
          style={{ ['--kpi-accent' as string]: '#d08300' }}
        >
          <div className="kpi-label">Uyarı</div>
          <div className="kpi-value">{stats.warning}</div>
        </div>
        <div
          className="kpi-card kpi-card-hero kpi-card-compact quality-kpi-plain ai-ops-kpi"
          style={{ ['--kpi-accent' as string]: '#d08300' }}
        >
          <div className="kpi-label">Yüksek Öncelik</div>
          <div className="kpi-value">{stats.highPriority}</div>
        </div>
      </div>

      <div className="ai-insight-toolbar">
        <div className="ai-filter-chips" role="group" aria-label="Önem filtresi">
          {severityFilters.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`catalog-filter-chip ${severityFilter === f.id ? 'active' : ''}`}
              onClick={() => setSeverityFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="ai-ops-result-count">{filtered.length} öneri</span>
      </div>

      <div className="ai-ops-grid">
        {filtered.map((insight) => (
          <article
            key={insight.id}
            className="ai-ops-card"
            style={{ ['--insight-accent' as string]: severityAccent(insight.severity) }}
          >
            <span className="ai-ops-priority" style={{ color: severityAccent(insight.severity) }}>
              {severityLabel(insight.severity)}
            </span>
            <h3>{insight.title}</h3>
            <p className="ai-ops-card-desc">{insight.description}</p>
            <div className="ai-ops-card-footer">
              <span className="ai-ops-dataset-chip" title={insight.datasetName ?? 'Genel'}>
                <Database size={11} aria-hidden />
                Veri Seti: {insight.datasetName ?? 'Genel'}
              </span>
              <button
                type="button"
                className="ai-ops-review-btn"
                onClick={() => setSelected(insight)}
              >
                İncele
                <ArrowRight size={11} aria-hidden />
              </button>
            </div>
          </article>
        ))}
      </div>

      {selected && (
        <>
          <div className="detail-overlay" onClick={() => setSelected(null)} />
          <aside className="detail-panel ai-ops-detail">
            <div className="detail-header">
              <div>
                <span
                  className="ai-ops-priority"
                  style={{ color: severityAccent(selected.severity) }}
                >
                  {severityLabel(selected.severity)}
                </span>
                <h2>{selected.title}</h2>
                <p>
                  {selected.datasetName ?? 'Genel'} · {selected.timestamp}
                </p>
              </div>
              <button className="close-btn" onClick={() => setSelected(null)} aria-label="Kapat">
                <X size={16} />
              </button>
            </div>
            <div className="detail-body">
              <p className="ai-ops-detail-desc">{selected.description}</p>

              <div className="ai-ops-detail-grid">
                <div>
                  <span>Öncelik</span>
                  <strong className={`badge ${priorityBadgeClass(selected.priority)}`}>
                    {selected.priority}
                  </strong>
                </div>
                <div>
                  <span>Güven Seviyesi</span>
                  <strong>%{selected.confidence}</strong>
                </div>
                <div>
                  <span>Risk Seviyesi</span>
                  <strong className={`badge ${riskBadgeClass(selected.riskLevel)}`}>
                    {selected.riskLevel}
                  </strong>
                </div>
                <div>
                  <span>Kategori</span>
                  <strong>{selected.category}</strong>
                </div>
              </div>

              <div className="ai-ops-detail-block">
                <span>Önerilen Aksiyon</span>
                <p>{selected.recommendedAction}</p>
              </div>
              <div className="ai-ops-detail-block">
                <span>Beklenen Etki</span>
                <p>{selected.expectedImpact}</p>
              </div>

              {selected.datasetId && (
                <button
                  type="button"
                  className="btn-primary quality-detail-cta"
                  onClick={() => navigate(`/catalog/${selected.datasetId}?tab=quality`)}
                >
                  Veri seti detayına git
                </button>
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
