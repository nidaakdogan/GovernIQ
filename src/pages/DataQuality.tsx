import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { X, ExternalLink } from 'lucide-react';
import { useCatalogModel } from '../hooks/useCatalogModel';
import type { RiskLevel } from '../types';
import {
  formatDateTimeDisplay,
  RISK_LEVEL_THRESHOLDS,
  qualityProblemStatusClass,
  type QualityProblemStatus,
} from '../utils/helpers';
import { HoverAnchor } from '../components/charts/RichTooltip';

function riskBarFill(risk: RiskLevel): string {
  switch (risk) {
    case 'Kritik':
      return '#c42b32';
    case 'Yüksek':
      return '#d08300';
    case 'Orta':
      return '#c9a227';
    case 'Düşük':
      return '#107c10';
  }
}

function riskBadgeClass(risk: RiskLevel) {
  switch (risk) {
    case 'Kritik':
      return 'badge-danger';
    case 'Yüksek':
      return 'badge-priority-high';
    case 'Orta':
      return 'badge-warning';
    case 'Düşük':
      return 'badge-success';
  }
}

function priorityBadgeClass(priority: RiskLevel | string) {
  return riskBadgeClass(priority as RiskLevel);
}

function dimBarFill(score: number): string {
  if (score < 80) return '#d08300';
  return '#9aa8b5';
}

const monthLabels: Record<string, string> = {
  Mar: 'Mart',
  Nis: 'Nisan',
  May: 'Mayıs',
  Haz: 'Haziran',
  Tem: 'Temmuz',
  Ağu: 'Ağustos',
};

const dateRangeOptions = [
  { value: '', label: 'Tümü' },
  { value: '7d', label: 'Son 7 gün' },
  { value: '30d', label: 'Son 30 gün' },
  { value: '90d', label: 'Son 90 gün' },
] as const;

type ProblemRow = {
  id: string;
  time: string;
  detectedAt: string;
  datasetId: string;
  dataset: string;
  problem: string;
  problemType: string;
  field: string;
  priority: string;
  status: string;
  owner: string;
  lastUpdated: string;
  description: string;
  affectedRecords: number;
  recommendedAction: string;
};

function withinDateRange(lastUpdated: string, range: string) {
  if (!range) return true;
  const days = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : 0;
  if (!days) return true;
  const updated = new Date(lastUpdated.replace(' ', 'T'));
  if (Number.isNaN(updated.getTime())) return true;
  const cutoff = new Date('2026-08-06T13:18:00');
  cutoff.setDate(cutoff.getDate() - days);
  return updated >= cutoff;
}

function ProblemDetailModal({
  problem,
  onClose,
}: {
  problem: ProblemRow;
  onClose: () => void;
}) {
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="quality-problem-overlay" role="presentation" onClick={onClose}>
      <div
        className="quality-problem-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="qp-detail-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="quality-problem-modal-header">
          <div>
            <h2 id="qp-detail-title">{problem.problem}</h2>
            <p className="quality-problem-modal-sub">
              {problem.dataset} · {problem.problemType}
            </p>
          </div>
          <button type="button" className="btn-secondary" onClick={onClose} aria-label="Kapat">
            <X size={16} />
          </button>
        </div>

        <div className="quality-problem-modal-body">
          <p className="quality-problem-desc">{problem.description}</p>
          <div className="quality-problem-dl">
            <div>
              <span>Problem Türü</span>
              <strong>{problem.problemType}</strong>
            </div>
            <div>
              <span>Etkilenen Alan</span>
              <strong>{problem.field}</strong>
            </div>
            <div>
              <span>Öncelik</span>
              <strong>
                <span
                  className={`badge status-badge-strong priority-badge ${priorityBadgeClass(problem.priority)}`}
                >
                  {problem.priority}
                </span>
              </strong>
            </div>
            <div>
              <span>Durum</span>
              <strong>
                <span
                  className={`quality-status-chip ${qualityProblemStatusClass(problem.status as QualityProblemStatus)}`}
                >
                  {problem.status}
                </span>
              </strong>
            </div>
            <div>
              <span>Etkilenen Kayıt</span>
              <strong>{problem.affectedRecords.toLocaleString('tr-TR')}</strong>
            </div>
            <div>
              <span>Veri Sahibi</span>
              <strong>{problem.owner}</strong>
            </div>
            <div>
              <span>Tespit Zamanı</span>
              <strong>{formatDateTimeDisplay(problem.detectedAt)}</strong>
            </div>
            <div>
              <span>Son Güncelleme</span>
              <strong>{formatDateTimeDisplay(problem.lastUpdated)}</strong>
            </div>
          </div>
          <div className="quality-problem-action">
            <span className="quality-problem-action-label">Önerilen Aksiyon</span>
            <p>{problem.recommendedAction}</p>
          </div>
        </div>

        <div className="quality-problem-modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Kapat
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => navigate(`/catalog/${problem.datasetId}?tab=quality`)}
          >
            Kalite Raporuna Git <ExternalLink size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function DataQuality() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const monthParam = searchParams.get('month');
  const {
    datasets,
    qualityDimensions,
    qualityOpsKpis,
    qualityRecentProblems,
    qualityScoreBars,
    qualityTrend,
  } = useCatalogModel();

  const [owner, setOwner] = useState('');
  const [system, setSystem] = useState('');
  const [risk, setRisk] = useState('');
  const [datasetId, setDatasetId] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [selectedProblem, setSelectedProblem] = useState<ProblemRow | null>(null);

  const opsKpiList = useMemo(() => {
    const opsKpis = [
      {
        id: 'avg',
        label: 'Ortalama Veri Kalitesi',
        value: `%${qualityOpsKpis.averageQuality}`,
        meta: 'Ortalama',
        accent: qualityOpsKpis.averageQuality < 80 ? '#d08300' : '#107c10',
        tooltip: {
          title: 'Ortalama Veri Kalitesi',
          description:
            'Katalogdaki tüm veri setlerinin kalite skorlarının ortalamasıdır. Dashboard kalite KPI’sı ile aynı kaynaktan gelir.',
          rows: [
            { label: 'Hesaplama', value: 'Σ skor / veri seti sayısı' },
            { label: 'Hedef', value: '%80' },
          ],
          compact: true as const,
        },
      },
      {
        id: 'critical',
        label: 'Kritik Veri Seti Sayısı',
        value: String(qualityOpsKpis.criticalDatasets),
        meta: 'Kritik',
        accent: '#c42b32',
        tooltip: {
          title: 'Kritik Veri Seti',
          description:
            'Risk seviyesi Kritik olan veri setleri. Eşik: kalite skoru 0–69 veya katalogda Kritik risk etiketi.',
          rows: RISK_LEVEL_THRESHOLDS.filter((t) => t.level === 'Kritik').map((t) => ({
            label: t.range,
            value: t.description,
          })),
          compact: true as const,
        },
      },
      {
        id: 'open',
        label: 'Açık Kalite Problemi',
        value: String(qualityOpsKpis.openProblems),
        meta: 'Açık',
        accent: '#d08300',
        tooltip: {
          title: 'Açık Kalite Problemi',
          description:
            'Durumu Açık, İnceleniyor veya Beklemede olan kalite problemlerinin toplamıdır. Çözüldü kayıtlar dahil değildir.',
          rows: [
            { label: 'Durumlar', value: 'Açık · İnceleniyor · Beklemede' },
            { label: 'Kaynak', value: 'Son Kalite Problemleri' },
          ],
          compact: true as const,
        },
      },
      {
        id: 'trend',
        label: 'Son 30 Günlük Kalite Trendi',
        value: `${qualityOpsKpis.trendUp ? '↑' : '↓'} ${qualityOpsKpis.trendDelta > 0 ? '+' : ''}${qualityOpsKpis.trendDelta}`,
        meta: qualityOpsKpis.trendUp ? 'Artış' : 'Düşüş',
        accent: qualityOpsKpis.trendUp ? '#107c10' : '#c42b32',
        tooltip: {
          title: 'Kalite Trendi',
          description:
            'Son aya göre genel kalite skorundaki değişim (puan). Dashboard eğilim grafiği ile uyumludur.',
          rows: [
            {
              label: 'Değişim',
              value: `${qualityOpsKpis.trendDelta > 0 ? '+' : ''}${qualityOpsKpis.trendDelta} puan`,
              tone: qualityOpsKpis.trendUp ? ('up' as const) : ('down' as const),
            },
            { label: 'Pencere', value: 'Son 30 gün' },
          ],
          compact: true as const,
        },
      },
    ];
    return opsKpis.map((kpi) => ({
      ...kpi,
      tooltip: {
        ...kpi.tooltip,
        rows: [...kpi.tooltip.rows],
      },
    }));
  }, [qualityOpsKpis]);

  const owners = useMemo(
    () => [...new Set(datasets.map((d) => d.owner))].sort((a, b) => a.localeCompare(b, 'tr')),
    [datasets],
  );
  const systems = useMemo(
    () => [...new Set(datasets.map((d) => d.sourceSystem))].sort((a, b) => a.localeCompare(b, 'tr')),
    [datasets],
  );

  const monthFocus = (() => {
    if (!monthParam) return null;
    const point = qualityTrend.find((p) => p.month === monthParam);
    if (!point) return null;
    return {
      label: monthLabels[point.month] ?? point.month,
      score: point.score,
      change: point.change,
    };
  })();

  useEffect(() => {
    const ds = searchParams.get('dataset');
    if (ds) setDatasetId(ds);
  }, [searchParams]);

  const hasFilters = Boolean(owner || system || risk || datasetId || dateRange);

  const clearFilters = () => {
    setOwner('');
    setSystem('');
    setRisk('');
    setDatasetId('');
    setDateRange('');
    if (searchParams.get('dataset')) {
      const next = new URLSearchParams(searchParams);
      next.delete('dataset');
      setSearchParams(next, { replace: true });
    }
  };

  const matchesDatasetFilters = (ds: {
    id: string;
    owner: string;
    risk: RiskLevel;
    lastUpdated: string;
  }) => {
    const full = datasets.find((d) => d.id === ds.id);
    if (!full) return false;
    if (owner && full.owner !== owner) return false;
    if (system && full.sourceSystem !== system) return false;
    if (risk && ds.risk !== risk) return false;
    if (datasetId && full.id !== datasetId) return false;
    if (!withinDateRange(full.lastUpdated, dateRange)) return false;
    return true;
  };

  const riskiest = qualityScoreBars.filter(matchesDatasetFilters).slice(0, 5);

  const filteredProblems = qualityRecentProblems.filter((row) => {
    if (owner && row.owner !== owner) return false;
    if (datasetId && row.datasetId !== datasetId) return false;
    if (risk && row.priority !== risk) return false;
    const ds = datasets.find((d) => d.id === row.datasetId);
    if (system && ds?.sourceSystem !== system) return false;
    if (!withinDateRange(row.lastUpdated, dateRange)) return false;
    return true;
  });

  return (
    <div className="quality-ops-page quality-ops">
      {monthFocus && (
        <div className="quality-month-banner">
          <div>
            <strong>{monthFocus.label} kalite özeti</strong>
            <span>
              Ortalama skor %{monthFocus.score}
              {monthFocus.change !== 0
                ? ` · Önceki aya göre ${monthFocus.change > 0 ? '+' : ''}${monthFocus.change}`
                : ''}
            </span>
          </div>
          <button
            type="button"
            className="btn-secondary catalog-filter-chip"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete('month');
              setSearchParams(next);
            }}
          >
            Kapat <X size={14} />
          </button>
        </div>
      )}

      <div className="quality-filters">
        <label className="catalog-filter">
          <span>Veri Sahibi</span>
          <select value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">Tümü</option>
            {owners.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>
        <label className="catalog-filter">
          <span>Kaynak Sistem</span>
          <select value={system} onChange={(e) => setSystem(e.target.value)}>
            <option value="">Tümü</option>
            {systems.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="catalog-filter">
          <span>Risk Seviyesi</span>
          <select value={risk} onChange={(e) => setRisk(e.target.value)} title="Kalite skoruna göre risk eşikleri">
            <option value="">Tümü</option>
            {RISK_LEVEL_THRESHOLDS.map((r) => (
              <option key={r.level} value={r.level}>
                {r.level} ({r.range})
              </option>
            ))}
          </select>
        </label>
        <label className="catalog-filter">
          <span>Veri Seti</span>
          <select value={datasetId} onChange={(e) => setDatasetId(e.target.value)}>
            <option value="">Tümü</option>
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="catalog-filter">
          <span>Tarih Aralığı</span>
          <select value={dateRange} onChange={(e) => setDateRange(e.target.value)}>
            {dateRangeOptions.map((o) => (
              <option key={o.value || 'all'} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <div className="catalog-clear-wrap">
          <button
            type="button"
            className={`btn-secondary catalog-clear-btn ${hasFilters ? 'is-active' : ''}`}
            onClick={clearFilters}
            disabled={!hasFilters}
          >
            <X size={14} />
            Temizle
          </button>
        </div>
      </div>

      <div className="quality-kpi-row">
        {opsKpiList.map((kpi) => (
          <HoverAnchor key={kpi.id} content={kpi.tooltip}>
            {(bind) => (
              <div
                className="kpi-card kpi-card-hero kpi-card-compact quality-kpi-plain"
                style={{ ['--kpi-accent' as string]: kpi.accent }}
                {...bind}
              >
                <div className="kpi-label">{kpi.label}</div>
                <div className="kpi-value">{kpi.value}</div>
                <div className="kpi-meta">{kpi.meta}</div>
              </div>
            )}
          </HoverAnchor>
        ))}
      </div>

      <div className="quality-ops-mid">
        <div className="card quality-list-card">
          <div className="card-header">
            <div className="card-title chart-card-title">En Riskli Veri Setleri</div>
            <span className="quality-card-meta">Top 5</span>
          </div>
          <div className="card-body quality-risk-list">
            {riskiest.length === 0 ? (
              <div className="quality-empty-hint">Filtreye uyan veri seti yok.</div>
            ) : (
              riskiest.map((entry) => {
                const fill = riskBarFill(entry.risk as RiskLevel);
                return (
                  <button
                    type="button"
                    key={entry.id}
                    className="quality-risk-row"
                    onClick={() => navigate(`/catalog/${entry.id}?tab=quality`)}
                  >
                    <span className="quality-risk-name">{entry.name}</span>
                    <div className="quality-bar quality-risk-bar">
                      <div
                        className="quality-bar-fill"
                        style={{ width: `${entry.score}%`, background: fill }}
                      />
                    </div>
                    <em className="quality-risk-score" style={{ color: fill }}>
                      %{entry.score}
                    </em>
                    <span
                      className={`badge status-badge-strong priority-badge ${riskBadgeClass(entry.risk as RiskLevel)}`}
                    >
                      {entry.risk}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="card quality-list-card">
          <div className="card-header">
            <div className="card-title chart-card-title">Kalite Boyutları</div>
          </div>
          <div className="card-body quality-dim-list">
            {qualityDimensions.map((dim) => {
              const fill = dimBarFill(dim.score);
              const weak = dim.score < 80;
              return (
                <HoverAnchor
                  key={dim.id}
                  content={{
                    title: dim.label,
                    description: dim.description,
                    rows: [
                      { label: 'Skor', value: `%${dim.score}` },
                      { label: 'Hedef', value: '%80' },
                      {
                        label: 'Durum',
                        value: weak ? 'Hedefin altında' : 'Hedef bandında',
                        tone: weak ? 'down' : 'up',
                      },
                    ],
                    hint: dim.hint,
                    compact: true,
                  }}
                >
                  {(bind) => (
                    <div className="quality-dim-row" {...bind}>
                      <div className="quality-dim-head">
                        <strong>{dim.label}</strong>
                        <em style={{ color: weak ? '#d08300' : '#5a6a7e' }}>%{dim.score}</em>
                      </div>
                      <div className="quality-bar quality-dim-bar">
                        <div
                          className="quality-bar-fill"
                          style={{ width: `${dim.score}%`, background: fill }}
                        />
                      </div>
                    </div>
                  )}
                </HoverAnchor>
              );
            })}
          </div>
        </div>
      </div>

      <div className="card quality-problems-card quality-problems-main">
        <div className="card-header">
          <div className="card-title chart-card-title">Son Kalite Problemleri</div>
          <span className="quality-problems-count">{filteredProblems.length} kayıt</span>
        </div>
        <div className="card-body quality-problems-body">
          <div className="table-wrap quality-problems-wrap">
            <table className="data-table quality-problems-table">
              <thead>
                <tr>
                  <th>Tespit Zamanı</th>
                  <th>Veri Seti</th>
                  <th>Problem</th>
                  <th>Tür</th>
                  <th>Öncelik</th>
                  <th>Durum</th>
                  <th>Veri Sahibi</th>
                  <th>Son Güncelleme</th>
                </tr>
              </thead>
              <tbody>
                {filteredProblems.length === 0 ? (
                  <tr className="quality-empty-row">
                    <td colSpan={8}>Filtreye uyan kalite problemi yok.</td>
                  </tr>
                ) : (
                  filteredProblems.map((row) => (
                    <tr
                      key={row.id}
                      className="quality-problem-row"
                      onClick={() => setSelectedProblem(row)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedProblem(row);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={`${row.problem} detayını aç`}
                    >
                      <td className="nowrap text-secondary">
                        {formatDateTimeDisplay(row.detectedAt)}
                      </td>
                      <td>
                        <span className="dataset-name">{row.dataset}</span>
                      </td>
                      <td className="quality-problem-text">{row.problem}</td>
                      <td>
                        <span className="quality-type-chip">{row.problemType}</span>
                      </td>
                      <td>
                        <span
                          className={`badge status-badge-strong priority-badge ${priorityBadgeClass(row.priority)}`}
                        >
                          {row.priority}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`quality-status-chip ${qualityProblemStatusClass(row.status as QualityProblemStatus)}`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="nowrap">{row.owner}</td>
                      <td className="nowrap text-secondary">
                        {formatDateTimeDisplay(row.lastUpdated)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {selectedProblem && (
        <ProblemDetailModal problem={selectedProblem} onClose={() => setSelectedProblem(null)} />
      )}
    </div>
  );
}
