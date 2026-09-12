import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  X,
  MoreVertical,
  ExternalLink,
  Pencil,
  History,
  GitBranch,
  ShieldCheck,
  BookOpen,
  ScrollText,
  Database,
  AlertTriangle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useCatalogModel } from '../hooks/useCatalogModel';
import { getQualityMetrics } from '../data/qualityCompute';
import type { Dataset, DatasetStatus, Sensitivity } from '../types';
import {
  formatDateTimeDisplay,
  formatDateTimeParts,
  scoreColor,
  sensitivityBadgeClass,
  statusBadgeClass,
} from '../utils/helpers';
import { HoverCard } from '../components/charts/RichTooltip';

const sensitivities: Sensitivity[] = ['Herkese Açık', 'Dahili', 'Gizli', 'Kısıtlı'];

const statuses: DatasetStatus[] = [
  'Aktif',
  'Revizyonda',
  'İnceleniyor',
  'Taslak',
  'Onay Bekliyor',
  'Pasif',
  'Arşiv',
];

const qualityOptions = [
  { value: '', label: 'Tümü' },
  { value: '90', label: '≥ %90' },
  { value: '80', label: '≥ %80' },
  { value: '70', label: '≥ %70' },
  { value: 'low', label: '< %70' },
];

const updateReasons = [
  'Şema senkronizasyonu',
  'Kalite kuralı güncellemesi',
  'Metadata zenginleştirme',
  'Sahip ataması',
  'Periyodik tarama',
];

function qualityHoverRows(dataset: Dataset) {
  const metrics = getQualityMetrics(dataset);
  return [
    { label: 'Kalite Skoru', value: `%${dataset.qualityScore}` },
    { label: 'Eksik Veri', value: `%${metrics.missingData}` },
    { label: 'Yinelenen Kayıt', value: `%${metrics.duplicates}` },
    { label: 'Geçersiz Format', value: `%${metrics.invalidFormat}` },
    { label: 'Boş Alan', value: `%${metrics.nullFields}` },
    { label: 'Tutarsız Veri', value: `%${metrics.inconsistentData}` },
    { label: 'Risk', value: dataset.riskLevel },
  ];
}

function RowActionsMenu({ dataset }: { dataset: Dataset }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!btnRef.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const openMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const width = 220;
      const menuHeight = 280;
      let left = rect.right - width;
      let top = rect.bottom + 6;
      if (left < 8) left = 8;
      if (top + menuHeight > window.innerHeight) top = Math.max(8, rect.top - menuHeight);
      setPos({ top, left });
    }
    setOpen((v) => !v);
  };

  const run = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    setOpen(false);
    fn();
  };

  const goTab = (tab: string) => navigate(`/catalog/${dataset.id}?tab=${tab}`);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="row-actions-btn"
        aria-label={`${dataset.name} işlemleri`}
        aria-expanded={open}
        onClick={openMenu}
      >
        <MoreVertical size={18} />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="row-actions-menu"
            style={{ top: pos.top, left: pos.left }}
            role="menu"
          >
            <button type="button" role="menuitem" onClick={run(() => navigate(`/catalog/${dataset.id}`))}>
              <ExternalLink size={15} />
              Detay Görüntüle
            </button>
            <button type="button" role="menuitem" onClick={run(() => goTab('lineage'))}>
              <GitBranch size={15} />
              Veri Soy Ağacı
            </button>
            <button type="button" role="menuitem" onClick={run(() => goTab('quality'))}>
              <ShieldCheck size={15} />
              Kalite Raporu
            </button>
            <button type="button" role="menuitem" onClick={run(() => goTab('glossary'))}>
              <BookOpen size={15} />
              İş Sözlüğü
            </button>
            <button type="button" role="menuitem" onClick={run(() => goTab('policies'))}>
              <ScrollText size={15} />
              Politikalar
            </button>
            <button type="button" role="menuitem" onClick={run(() => goTab('overview'))}>
              <Pencil size={15} />
              Düzenle
            </button>
            <button type="button" role="menuitem" onClick={run(() => goTab('history'))}>
              <History size={15} />
              Geçmişi Görüntüle
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}

function CellHoverTip({
  content,
  children,
}: {
  content: Parameters<typeof HoverCard>[0];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !tipRef.current) return;
    const tip = tipRef.current;
    const rect = tip.getBoundingClientRect();
    let left = pos.x + 14;
    let top = pos.y + 14;
    if (left + rect.width > window.innerWidth - 10) left = pos.x - rect.width - 12;
    if (top + rect.height > window.innerHeight - 10) top = pos.y - rect.height - 12;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }, [open, pos]);

  return (
    <span
      className="catalog-cell-tip-host"
      onMouseEnter={(e) => {
        setPos({ x: e.clientX, y: e.clientY });
        setOpen(true);
      }}
      onMouseMove={(e) => setPos({ x: e.clientX, y: e.clientY })}
      onMouseLeave={() => setOpen(false)}
    >
      {children}
      {open &&
        createPortal(
          <div
            ref={tipRef}
            className="rich-tooltip-portal"
            style={{ left: pos.x + 14, top: pos.y + 14 }}
          >
            <HoverCard {...content} />
          </div>,
          document.body,
        )}
    </span>
  );
}

export function DataCatalog() {
  const { datasets, averageQualityScore, criticalDatasets } = useCatalogModel();
  const sourceSystems = useMemo(
    () => [...new Set(datasets.map((d) => d.sourceSystem))].sort((a, b) => a.localeCompare(b, 'tr')),
    [datasets],
  );
  const [query, setQuery] = useState('');
  const [sensitivity, setSensitivity] = useState('');
  const [status, setStatus] = useState('');
  const [qualityMin, setQualityMin] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const systemFilter = searchParams.get('system') ?? '';
  const riskFilter = searchParams.get('risk') ?? '';
  const [localSystem, setLocalSystem] = useState(systemFilter);

  useEffect(() => {
    setLocalSystem(systemFilter);
  }, [systemFilter]);

  const clearFilters = () => {
    setQuery('');
    setLocalSystem('');
    setSensitivity('');
    setStatus('');
    setQualityMin('');
    setSearchParams({});
  };

  /** Katalog KPI’ları — merkezi catalog modelinden */
  const catalogKpis = useMemo(
    () => [
      {
        id: 'total',
        label: 'Toplam Veri Seti',
        value: String(datasets.length),
        meta: 'Katalogdaki varlık',
        icon: Database,
        accent: '#0078d4',
        bg: '#e8f4fc',
        onClick: () => clearFilters(),
      },
      {
        id: 'quality',
        label: 'Ortalama Kalite Skoru',
        value: `%${averageQualityScore}`,
        meta: 'Kurum geneli',
        icon: ShieldCheck,
        accent: '#0f7b3a',
        bg: '#dff6dd',
        onClick: () => navigate('/quality'),
      },
      {
        id: 'critical',
        label: 'Kritik Veri Seti',
        value: String(criticalDatasets.length),
        meta: 'Müdahale bekliyor',
        icon: AlertTriangle,
        accent: '#c42b32',
        bg: '#fde7e9',
        onClick: () => {
          const next = new URLSearchParams();
          next.set('risk', 'Kritik');
          setSearchParams(next);
        },
      },
    ],
    [datasets.length, averageQualityScore, criticalDatasets.length, navigate, setSearchParams],
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    const system = localSystem || systemFilter;
    return datasets.filter((d) => {
      if (riskFilter && d.riskLevel !== riskFilter) return false;
      if (system && d.sourceSystem !== system) return false;
      if (sensitivity && d.sensitivity !== sensitivity) return false;
      if (status && d.status !== status) return false;
      if (qualityMin === 'low' && d.qualityScore >= 70) return false;
      if (qualityMin && qualityMin !== 'low' && d.qualityScore < Number(qualityMin)) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.sourceSystem.toLowerCase().includes(q) ||
        d.owner.toLowerCase().includes(q) ||
        (d.ownerOrg?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [query, riskFilter, systemFilter, localSystem, sensitivity, status, qualityMin]);

  const hasFilters = Boolean(
    systemFilter ||
      localSystem ||
      riskFilter ||
      query ||
      sensitivity ||
      status ||
      qualityMin,
  );

  return (
    <div className="catalog-page">
      <div className="catalog-kpi-row">
        {catalogKpis.map((kpi) => (
          <button
            key={kpi.id}
            type="button"
            className="catalog-kpi-card catalog-kpi-card-btn"
            style={{ ['--kpi-accent' as string]: kpi.accent, ['--kpi-bg' as string]: kpi.bg }}
            onClick={kpi.onClick}
          >
            <div className="catalog-kpi-icon">
              <kpi.icon size={16} />
            </div>
            <div className="catalog-kpi-text">
              <span className="catalog-kpi-label">{kpi.label}</span>
              <span className="catalog-kpi-value">{kpi.value}</span>
              <span className="catalog-kpi-meta">{kpi.meta}</span>
            </div>
          </button>
        ))}
      </div>

      <div className="catalog-toolbar">
        <div className="catalog-search">
          <Search size={18} color="#8a9aab" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Veri setlerinde ara..."
            aria-label="Veri setlerinde ara"
          />
        </div>

        <div className="catalog-filters">
          <label className="catalog-filter">
            <span>Kaynak Sistem</span>
            <select
              value={localSystem}
              onChange={(e) => {
                const value = e.target.value;
                setLocalSystem(value);
                const next = new URLSearchParams(searchParams);
                if (value) next.set('system', value);
                else next.delete('system');
                next.delete('risk');
                setSearchParams(next);
              }}
            >
              <option value="">Tümü</option>
              {sourceSystems.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="catalog-filter">
            <span>Hassasiyet</span>
            <select value={sensitivity} onChange={(e) => setSensitivity(e.target.value)}>
              <option value="">Tümü</option>
              {sensitivities.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="catalog-filter">
            <span>Durum</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Tümü</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="catalog-filter">
            <span>Kalite Skoru</span>
            <select value={qualityMin} onChange={(e) => setQualityMin(e.target.value)}>
              {qualityOptions.map((o) => (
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
      </div>

      {(systemFilter || riskFilter) && (
        <div className="catalog-active-chips">
          {systemFilter && (
            <button type="button" className="catalog-filter-chip" onClick={clearFilters}>
              Sistem: {systemFilter}
              <X size={14} />
            </button>
          )}
          {riskFilter && (
            <button type="button" className="catalog-filter-chip" onClick={clearFilters}>
              Risk: {riskFilter}
              <X size={14} />
            </button>
          )}
        </div>
      )}

      <div className="card catalog-table-card">
        <div className="table-wrap">
          <table className="data-table catalog-table">
            <colgroup>
              <col className="col-dataset" />
              <col className="col-system" />
              <col className="col-owner" />
              <col className="col-sensitivity" />
              <col className="col-quality" />
              <col className="col-updated" />
              <col className="col-status" />
              <col className="col-actions" />
            </colgroup>
            <thead>
              <tr>
                <th>Veri Seti</th>
                <th>Kaynak Sistem</th>
                <th>Veri Sahibi</th>
                <th>Hassasiyet</th>
                <th>Kalite Skoru</th>
                <th>Son Güncelleme</th>
                <th>Durum</th>
                <th className="catalog-actions-col" aria-label="İşlemler" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((ds, index) => {
                const { date, time } = formatDateTimeParts(ds.lastUpdated);
                const reason = updateReasons[index % updateReasons.length];
                return (
                  <tr
                    key={ds.id}
                    className="catalog-row-clickable"
                    onClick={() => navigate(`/catalog/${ds.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/catalog/${ds.id}`);
                      }
                    }}
                    tabIndex={0}
                    role="link"
                    aria-label={`${ds.name} detayını aç`}
                  >
                    <td>
                      <span className="dataset-name">{ds.name}</span>
                    </td>
                    <td>{ds.sourceSystem}</td>
                    <td>
                      <div className="catalog-owner-cell">
                        <span className="catalog-owner-name">{ds.owner}</span>
                        {ds.ownerOrg && (
                          <span className="catalog-owner-org">{ds.ownerOrg}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${sensitivityBadgeClass(ds.sensitivity)}`}>
                        {ds.sensitivity}
                      </span>
                    </td>
                    <td>
                      <CellHoverTip
                        content={{
                          title: `${ds.name} · Kalite`,
                          rows: qualityHoverRows(ds),
                          hint: 'Kalite detayına Git →',
                        }}
                      >
                        <span
                          className="score-pill catalog-score-pill"
                          style={{ color: scoreColor(ds.qualityScore) }}
                        >
                          <span
                            className="score-dot"
                            style={{ background: scoreColor(ds.qualityScore) }}
                          />
                          <strong>%{ds.qualityScore}</strong>
                        </span>
                      </CellHoverTip>
                    </td>
                    <td className="catalog-date-cell">
                      <CellHoverTip
                        content={{
                          title: 'Son Güncelleme',
                          rows: [
                            { label: 'Güncelleyen', value: ds.technicalOwner },
                            { label: 'Neden', value: reason },
                            { label: 'Son Güncelleme', value: formatDateTimeDisplay(ds.lastUpdated) },
                            { label: 'Veri Sahibi', value: ds.owner },
                          ],
                        }}
                      >
                        <span className="catalog-datetime">
                          <span className="catalog-date">{date}</span>
                          {time && <span className="catalog-time">{time}</span>}
                        </span>
                      </CellHoverTip>
                    </td>
                    <td>
                      <span
                        className={`badge status-badge-strong ${statusBadgeClass(ds.status)}`}
                      >
                        {ds.status}
                      </span>
                    </td>
                    <td className="catalog-actions-col" onClick={(e) => e.stopPropagation()}>
                      <RowActionsMenu dataset={ds} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
