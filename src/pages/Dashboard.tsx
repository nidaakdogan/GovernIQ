import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Database,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  LabelList,
  Rectangle,
  ReferenceLine,
} from 'recharts';
import type { RectangleProps } from 'recharts';
import {
  DASHBOARD_PERIODS,
  getDashboardSnapshot,
  type DashboardPeriodKey,
} from '../data/dashboardPeriod';
import { useDataStoreVersion } from '../hooks/useCatalogModel';
import { darkenHex, riskBadgeClass, shortChartLabel } from '../utils/helpers';
import type { RiskLevel } from '../types';
import {
  ChartTooltip,
  HoverAnchor,
  FloatingHoverCard,
  type HoverCardContent,
} from '../components/charts/RichTooltip';
import { SystemDistributionChart } from '../components/charts/SystemDistributionChart';
import {
  DASH_CHART_AXIS,
  DASH_CHART_AXIS_BOLD,
  DASH_CHART_AXIS_SM,
  DASH_CHART_LABEL,
} from '../utils/chartTheme';

const QUALITY_TARGET = 80;

function riskToneColor(risk: RiskLevel): string {
  switch (risk) {
    case 'Kritik':
      return '#c42b32';
    case 'Yüksek':
      return '#d08300';
    case 'Orta':
      return '#c9a227';
    default:
      return '#0f7b3a';
  }
}

function missingBarColor(rate: number): string {
  if (rate >= 10) return '#c42b32';
  if (rate >= 5) return '#d08300';
  return '#0078d4';
}

type ActiveBarProps = RectangleProps & {
  index?: number;
  activeIndex?: number | null;
  baseFill: string;
  layout?: 'horizontal' | 'vertical';
};

function InteractiveBar(props: ActiveBarProps) {
  const {
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    index = 0,
    activeIndex = null,
    baseFill,
    layout = 'horizontal',
    radius,
  } = props;
  const active = activeIndex === index;
  const fill = active ? darkenHex(baseFill, 0.18) : baseFill;

  if (layout === 'vertical') {
    const grow = active ? 4 : 0;
    return (
      <Rectangle
        x={Number(x) - grow / 2}
        y={y}
        width={Number(width) + grow}
        height={height}
        fill={fill}
        radius={radius}
        style={{ cursor: 'pointer', transition: 'all 140ms ease' }}
      />
    );
  }

  const grow = active ? 5 : 0;
  return (
    <Rectangle
      x={x}
      y={Number(y) - grow / 2}
      width={active ? Number(width) + 3 : width}
      height={Number(height) + grow}
      fill={fill}
      radius={radius}
      style={{ cursor: 'pointer', transition: 'all 140ms ease' }}
    />
  );
}

type TrendDotProps = {
  cx?: number;
  cy?: number;
  payload?: { month?: string };
  activeMonth?: string | null;
  latestMonth?: string;
};

function QualityTrendDot({
  cx = 0,
  cy = 0,
  payload,
  activeMonth,
  latestMonth,
}: TrendDotProps & { index?: number }) {
  const month = payload?.month;
  const isLatest = month === latestMonth;
  const isActive = month === activeMonth;
  const r = isActive ? 8 : isLatest ? 6 : 4;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill={isLatest || isActive ? darkenHex('#0078d4', 0.18) : '#0078d4'}
      stroke="#ffffff"
      strokeWidth={isLatest || isActive ? 2 : 1.5}
      style={{ cursor: 'pointer' }}
    />
  );
}

export function Dashboard() {
  const navigate = useNavigate();
  const storeVersion = useDataStoreVersion();
  const [period, setPeriod] = useState<DashboardPeriodKey>('6m');
  const [activeMissing, setActiveMissing] = useState<number | null>(null);
  const [activeDuplicate, setActiveDuplicate] = useState<number | null>(null);
  const [activeMonth, setActiveMonth] = useState<string | null>(null);
  const [trendTipPos, setTrendTipPos] = useState({ x: 0, y: 0 });
  const [barTipPos, setBarTipPos] = useState({ x: 0, y: 0 });

  const snap = useMemo(() => getDashboardSnapshot(period), [period, storeVersion]);
  const {
    periodLabel,
    chartTitle,
    totalDatasets,
    qualityScore,
    criticalIssues,
    aiRecommendations,
    aiRecommendationItems,
    trend: filteredTrend,
    systemDistribution,
    missingDataRates,
    duplicateAnalysis,
    riskiestDatasets: topRisks,
  } = snap;

  useEffect(() => {
    setActiveMissing(null);
    setActiveDuplicate(null);
    setActiveMonth(null);
  }, [period]);

  const latestTrendMonth = filteredTrend[filteredTrend.length - 1]?.month;
  const activeTrendPoint =
    activeMonth != null
      ? filteredTrend.find((point) => point.month === activeMonth) ?? null
      : null;
  const duplicateMax = Math.max(...duplicateAnalysis.map((d) => d.rate), 1);
  const duplicateDomainMax = Math.ceil(duplicateMax * 1.25 * 2) / 2;

  const kpis: Array<{
    label: string;
    value: string;
    meta: string;
    icon: typeof Database;
    accent: string;
    bg: string;
    href: string;
    tooltip: HoverCardContent;
  }> = [
    {
      label: 'Toplam Veri Seti',
      value: String(totalDatasets),
      meta: `Halka grafik ile aynı · ${periodLabel}`,
      icon: Database,
      accent: '#0078d4',
      bg: '#e8f4fc',
      href: '/catalog',
      tooltip: {
        title: 'Toplam Veri Seti',
        description: `${periodLabel} kapsamı: ${totalDatasets} veri seti. Kaynak Sistem Dağılımı toplamı ile birebir aynıdır.`,
        hint: 'Veri Kataloğuna Git →',
        compact: true,
      },
    },
    {
      label: 'Veri Kalite Skoru',
      value: `%${qualityScore}`,
      meta: 'Eğilim grafiği ortalaması',
      icon: ShieldCheck,
      accent: '#0f7b3a',
      bg: '#dff6dd',
      href: '/quality',
      tooltip: {
        title: 'Veri Kalite Skoru',
        description:
          'Veri Kalitesi Eğilimi noktalarının ortalamasıdır. Yüksek eksik / yinelenen oranlar skoru düşürür.',
        hint: 'Veri Kalitesi modülüne Git →',
        compact: true,
      },
    },
    {
      label: 'Kritik Veri Sorunu',
      value: String(criticalIssues),
      meta:
        topRisks.filter((r) => r.risk === 'Kritik').length > 0
          ? `Risk listesi: ${topRisks
              .filter((r) => r.risk === 'Kritik' || (r.risk === 'Yüksek' && r.score < 75))
              .map((r) => r.name)
              .slice(0, 2)
              .join(', ')}`
          : 'Müdahale bekliyor',
      icon: AlertTriangle,
      accent: '#c42b32',
      bg: '#fde7e9',
      href: '/catalog?risk=Kritik',
      tooltip: {
        title: 'Kritik Veri Sorunu',
        description: `Risk Öncelik Listesi’ndeki kritik / yüksek müdahale adaylarından türetilir (${periodLabel}).`,
        hint: 'Kritik sorunlar listesine Git →',
        compact: true,
      },
    },
    {
      label: 'Yapay Zekâ Önerileri',
      value: String(aiRecommendations),
      meta: aiRecommendationItems[0]
        ? aiRecommendationItems[0].title.length > 36
          ? `${aiRecommendationItems[0].title.slice(0, 34)}…`
          : aiRecommendationItems[0].title
        : 'Dönemsel aksiyon',
      icon: Sparkles,
      accent: '#d08300',
      bg: '#fff4ce',
      href: '/ai-insights',
      tooltip: {
        title: 'Yapay Zekâ Önerileri',
        description: aiRecommendationItems
          .slice(0, 3)
          .map((item) => item.title)
          .join(' · '),
        hint: 'AI Analiz Merkezine Git →',
        compact: true,
      },
    },
  ];

  const goQualityMonth = useCallback(
    (month?: string) => {
      if (month) navigate(`/quality?month=${encodeURIComponent(month)}`);
      else navigate('/quality');
    },
    [navigate],
  );

  const goDatasetQuality = useCallback(
    (id?: string) => {
      if (id) navigate(`/quality?dataset=${encodeURIComponent(id)}`);
      else navigate('/quality');
    },
    [navigate],
  );

  return (
    <div className="dash-page" key={period}>
      <div className="dash-toolbar">
        <div className="dash-toolbar-meta">
          <div className="dash-meta-block">
            <span className="dash-meta-label">Görüntülenen Dönem</span>
            <span className="dash-meta-value">{periodLabel}</span>
          </div>
        </div>
        <div className="dash-period-group" role="group" aria-label="Dönem filtresi">
          {DASHBOARD_PERIODS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`dash-period-chip ${period === option.id ? 'is-active' : ''}`}
              onClick={() => setPeriod(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="dash-grid dash-grid-spacious">
        {kpis.map((kpi) => (
          <HoverAnchor key={kpi.label} content={kpi.tooltip}>
            {(bind) => (
              <button
                type="button"
                className="kpi-card kpi-card-btn kpi-card-hero kpi-card-compact dash-3"
                style={{ ['--kpi-accent' as string]: kpi.accent, ['--kpi-bg' as string]: kpi.bg }}
                onClick={() => navigate(kpi.href)}
                {...bind}
              >
                <div className="kpi-icon">
                  <kpi.icon size={16} />
                </div>
                <div className="kpi-label">{kpi.label}</div>
                <div className="kpi-value">{kpi.value}</div>
                <div className="kpi-meta">{kpi.meta}</div>
              </button>
            )}
          </HoverAnchor>
        ))}

        <div className="card dash-7">
          <div className="card-header">
            <div className="card-title chart-card-title">{chartTitle}</div>
            <div className="dash-card-header-actions">
              <span className="dash-target-chip">Hedef %{QUALITY_TARGET}</span>
              <button
                type="button"
                className="card-link-hint card-link-hint-subtle"
                onClick={() => navigate('/quality')}
              >
                Veri Kalitesi <ExternalLink size={12} />
              </button>
            </div>
          </div>
          <div
            className="card-body dash-chart-body dash-chart-trend chart-hover-host"
            onMouseMove={(e) => setTrendTipPos({ x: e.clientX, y: e.clientY })}
          >
            <ResponsiveContainer width="100%" height="100%" debounce={50} key={`trend-${period}`}>
              <AreaChart
                data={filteredTrend}
                style={{ cursor: 'pointer' }}
                margin={{
                  top: 8,
                  right: 12,
                  left: 0,
                  bottom: period === '12m' || period === '30d' ? 8 : 4,
                }}
                onClick={(state) => {
                  const month = (state as { activeLabel?: string })?.activeLabel;
                  if (period !== '30d') goQualityMonth(month);
                  else navigate('/quality');
                }}
                onMouseMove={(state) => {
                  const month = (state as { activeLabel?: string })?.activeLabel;
                  setActiveMonth(month ?? null);
                }}
                onMouseLeave={() => setActiveMonth(null)}
              >
                <defs>
                  <linearGradient id={`qualityGrad-${period}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0078d4" stopOpacity={0.16} />
                    <stop offset="100%" stopColor="#0078d4" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#edf1f5" strokeOpacity={0.7} />
                <XAxis
                  dataKey="month"
                  tick={DASH_CHART_AXIS}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  minTickGap={period === '12m' ? 2 : 8}
                  angle={period === '12m' ? -25 : 0}
                  textAnchor={period === '12m' ? 'end' : 'middle'}
                  height={period === '12m' ? 42 : 28}
                />
                <YAxis
                  domain={[70, 100]}
                  tick={DASH_CHART_AXIS}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <ReferenceLine
                  y={QUALITY_TARGET}
                  stroke="#5a6a7e"
                  strokeDasharray="4 4"
                  strokeWidth={1.75}
                />
                <ChartTooltip
                  cursor={{
                    stroke: '#0078d4',
                    strokeWidth: 1.5,
                    strokeDasharray: '4 4',
                    strokeOpacity: 0.45,
                  }}
                  content={() => null}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke={activeMonth ? darkenHex('#0078d4', 0.12) : '#0078d4'}
                  strokeWidth={activeMonth ? 3 : 2.4}
                  fill={`url(#qualityGrad-${period})`}
                  style={{ cursor: 'pointer' }}
                  activeDot={{
                    r: 7,
                    fill: darkenHex('#0078d4', 0.22),
                    stroke: '#fff',
                    strokeWidth: 2,
                    cursor: 'pointer',
                  }}
                  dot={(props) => (
                    <QualityTrendDot
                      key={`dot-${props.payload?.month ?? props.index}`}
                      {...props}
                      activeMonth={activeMonth}
                      latestMonth={latestTrendMonth}
                    />
                  )}
                />
              </AreaChart>
            </ResponsiveContainer>
            {activeTrendPoint && (
              <FloatingHoverCard
                x={trendTipPos.x}
                y={trendTipPos.y}
                content={{
                  title: activeTrendPoint.tooltipTitle ?? activeTrendPoint.month,
                  description: activeTrendPoint.tooltipDescription,
                  rows: activeTrendPoint.tooltipRows,
                  compact: true,
                }}
              />
            )}
          </div>
        </div>

        <SystemDistributionChart
          key={`sys-${period}`}
          className="dash-5"
          data={systemDistribution}
          totalDatasets={totalDatasets}
        />

        <div className="card chart-card-tall dash-4" key={`miss-${period}`}>
          <div className="card-header">
            <div className="card-title chart-card-title">Eksik Veri Oranları</div>
          </div>
          <div
            className="card-body chart-card-body chart-hover-host"
            onMouseMove={(e) => setBarTipPos({ x: e.clientX, y: e.clientY })}
          >
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <BarChart
                data={missingDataRates}
                layout="vertical"
                margin={{ left: 12, right: 40, top: 8, bottom: 4 }}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eef4" horizontal={false} />
                <XAxis
                  type="number"
                  tick={DASH_CHART_AXIS_SM}
                  unit="%"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={118}
                  tick={DASH_CHART_AXIS_BOLD}
                  tickFormatter={(v) => shortChartLabel(String(v), 16)}
                  axisLine={false}
                  tickLine={false}
                />
                <Bar
                  dataKey="rate"
                  radius={[0, 2, 2, 0]}
                  barSize={20}
                  cursor="pointer"
                  onMouseEnter={(_, index) => setActiveMissing(index as number)}
                  onMouseLeave={() => setActiveMissing(null)}
                  onClick={(_, index) => {
                    const item = missingDataRates[index as number];
                    if (item?.id) goDatasetQuality(item.id);
                  }}
                >
                  {missingDataRates.map((entry, index) => (
                    <Cell
                      key={entry.id}
                      fill={
                        activeMissing === index
                          ? darkenHex(missingBarColor(entry.rate), 0.16)
                          : missingBarColor(entry.rate)
                      }
                    />
                  ))}
                  <LabelList
                    dataKey="rate"
                    position="right"
                    formatter={(v) => `%${v}`}
                    style={DASH_CHART_LABEL}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            {activeMissing != null && missingDataRates[activeMissing] && (
              <FloatingHoverCard
                x={barTipPos.x}
                y={barTipPos.y}
                content={{
                  title: missingDataRates[activeMissing].tooltipTitle,
                  rows: missingDataRates[activeMissing].tooltipRows,
                  compact: true,
                }}
              />
            )}
          </div>
        </div>

        <div className="card chart-card-tall dash-4" key={`dup-${period}`}>
          <div className="card-header">
            <div className="card-title chart-card-title">Yinelenen Kayıt Oranı</div>
          </div>
          <div
            className="card-body chart-card-body chart-hover-host"
            onMouseMove={(e) => setBarTipPos({ x: e.clientX, y: e.clientY })}
          >
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <BarChart
                data={duplicateAnalysis}
                layout="vertical"
                margin={{ left: 12, right: 44, top: 8, bottom: 4 }}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eef4" horizontal={false} />
                <XAxis
                  type="number"
                  tick={DASH_CHART_AXIS_SM}
                  unit="%"
                  domain={[0, duplicateDomainMax]}
                  tickCount={5}
                  allowDecimals
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={124}
                  tick={DASH_CHART_AXIS_BOLD}
                  tickFormatter={(v) => shortChartLabel(String(v), 18)}
                  axisLine={false}
                  tickLine={false}
                />
                <Bar
                  dataKey="rate"
                  fill="#d08300"
                  radius={[0, 2, 2, 0]}
                  barSize={20}
                  cursor="pointer"
                  shape={(props) => (
                    <InteractiveBar
                      {...props}
                      activeIndex={activeDuplicate}
                      baseFill="#d08300"
                      layout="horizontal"
                      radius={[0, 2, 2, 0]}
                    />
                  )}
                  onMouseEnter={(_, index) => setActiveDuplicate(index as number)}
                  onMouseLeave={() => setActiveDuplicate(null)}
                  onClick={(_, index) => {
                    const item = duplicateAnalysis[index as number];
                    if (item?.id) goDatasetQuality(item.id);
                  }}
                >
                  <LabelList
                    dataKey="rate"
                    position="right"
                    formatter={(v) => `%${v}`}
                    style={DASH_CHART_LABEL}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            {activeDuplicate != null && duplicateAnalysis[activeDuplicate] && (
              <FloatingHoverCard
                x={barTipPos.x}
                y={barTipPos.y}
                content={{
                  title: duplicateAnalysis[activeDuplicate].tooltipTitle,
                  rows: duplicateAnalysis[activeDuplicate].tooltipRows,
                  compact: true,
                }}
              />
            )}
          </div>
        </div>

        <div className="card chart-card-tall dash-4" key={`risk-${period}`}>
          <div className="card-header">
            <div className="card-title chart-card-title">Risk Öncelik Listesi</div>
            <button
              type="button"
              className="card-link-hint card-link-hint-subtle"
              onClick={() => navigate('/catalog')}
            >
              Katalog <ExternalLink size={12} />
            </button>
          </div>
          <div className="card-body chart-card-body risk-card-body">
            <div className="risk-priority-list risk-priority-compact">
              {topRisks.map((ds, i) => {
                const tone = riskToneColor(ds.risk as RiskLevel);
                return (
                  <HoverAnchor
                    key={ds.id}
                    content={{
                      title: ds.tooltipTitle,
                      rows: ds.tooltipRows,
                      compact: true,
                    }}
                  >
                    {(bind) => (
                      <button
                        type="button"
                        className="risk-priority-item"
                        onClick={() => navigate(`/catalog/${ds.id}`)}
                        {...bind}
                      >
                        <span className="risk-priority-rank">{i + 1}</span>
                        <div className="risk-priority-body">
                          <div className="risk-priority-top">
                            <strong>{ds.name}</strong>
                            <span className={`badge ${riskBadgeClass(ds.risk as RiskLevel)}`}>
                              {ds.risk}
                            </span>
                          </div>
                          <div className="risk-priority-meta">
                            <span style={{ color: tone }}>%{ds.score}</span>
                            <span className="risk-priority-drivers">
                              Eksik %{ds.missingRate} · Yinelenen %{ds.duplicateRate}
                            </span>
                          </div>
                          <div className="quality-bar" style={{ width: '100%' }}>
                            <div
                              className="quality-bar-fill"
                              style={{ width: `${ds.score}%`, background: tone }}
                            />
                          </div>
                        </div>
                      </button>
                    )}
                  </HoverAnchor>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
