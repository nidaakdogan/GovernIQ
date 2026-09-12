import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Hexagon } from 'lucide-react';
import { useCatalogModel } from '../hooks/useCatalogModel';
import { riskBadgeClass } from '../utils/helpers';
import type { RiskLevel } from '../types';

export function ExecutiveSummary() {
  const navigate = useNavigate();
  const { executiveSummary } = useCatalogModel();
  const { period, weekLabel, kpis, priorities, briefingPoints, expectedGains } =
    executiveSummary;

  return (
    <div className="exec-ops-page">
      <div className="exec-strip">
        <div className="exec-strip-main">
          <strong>{period}</strong>
          <span>{weekLabel}</span>
        </div>
      </div>

      <div className="exec-kpi-row">
        {kpis.map((kpi) => (
          <div key={kpi.id} className={`exec-kpi-plain tone-${kpi.tone}`}>
            <span className="exec-kpi-label">{kpi.label}</span>
            <strong className="exec-kpi-value">{kpi.value}</strong>
            <span className="exec-kpi-hint">{kpi.hint}</span>
            {'trend' in kpi && kpi.trend && (
              <span className={`exec-kpi-trend ${kpi.tone}`}>{kpi.trend}</span>
            )}
          </div>
        ))}
      </div>

      <div className="exec-mid-row">
        <div className="card exec-card">
          <div className="card-header">
            <div className="card-title chart-card-title">Öncelikli Aksiyonlar</div>
            <button
              type="button"
              className="btn-secondary exec-analysis-btn"
              onClick={() => navigate('/ai-insights')}
            >
              Detaylı Analizi Aç
              <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="card-body">
            <div className="priority-list exec-priority-list">
              {priorities.map((p, i) => (
                <button
                  type="button"
                  key={`${p.title}-${i}`}
                  className="priority-item priority-item-button exec-priority-item"
                  onClick={() => p.datasetId && navigate(`/catalog/${p.datasetId}?tab=quality`)}
                >
                  <div className="priority-num">{i + 1}</div>
                  <div className="exec-priority-copy">
                    <h4>{p.title}</h4>
                    <p className="exec-priority-action">{p.action}</p>
                  </div>
                  <div className="exec-priority-badges">
                    {typeof p.qualityScore === 'number' && (
                      <span className="exec-priority-score">%{p.qualityScore}</span>
                    )}
                    {p.riskLevel && (
                      <span className={`badge ${riskBadgeClass(p.riskLevel as RiskLevel)}`}>
                        {p.riskLevel === 'Kritik' || p.riskLevel === 'Yüksek'
                          ? `${p.riskLevel} Risk`
                          : p.riskLevel}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card exec-card gains-card">
          <div className="card-header">
            <div className="card-title chart-card-title">Beklenen Kazanımlar</div>
          </div>
          <div className="card-body">
            <ul className="gains-list exec-gains-list">
              {expectedGains.map((item) => (
                <li key={item}>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="card exec-card exec-briefing-card">
        <div className="card-header">
          <div className="card-title chart-card-title">AI Yönetici Notu</div>
          <span className="exec-briefing-badge">
            <Hexagon size={12} strokeWidth={2.4} aria-hidden="true" />
            GovernIQ AI
          </span>
        </div>
        <div className="card-body exec-briefing-body">
          <div className="exec-briefing-note">
            <ul className="exec-briefing-list">
              {briefingPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
