import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Sector } from 'recharts';
import { useCatalogModel } from '../../hooks/useCatalogModel';
import { darkenHex } from '../../utils/helpers';
import { HoverCard } from './RichTooltip';

type DistributionRow = {
  name: string;
  value: number;
  share: number;
  fill: string;
  lastUpdated?: string;
  tooltipTitle: string;
  tooltipRows?: Array<{ label: string; value: string }>;
  hint?: string;
};

type PieSectorProps = {
  cx?: number;
  cy?: number;
  innerRadius?: number;
  outerRadius?: number;
  startAngle?: number;
  endAngle?: number;
  fill?: string;
};

function SliceShape(
  props: PieSectorProps & { index?: number; isActive?: boolean; activeIndex?: number | null },
) {
  const {
    cx = 0,
    cy = 0,
    innerRadius = 0,
    outerRadius = 0,
    startAngle = 0,
    endAngle = 0,
    fill = '#0078d4',
    index = 0,
    isActive = false,
    activeIndex = null,
  } = props;
  const active = activeIndex === index || isActive;
  const dimmed = activeIndex !== null && activeIndex !== index;
  const activeFill = active ? darkenHex(fill, 0.14) : fill;
  const grow = active ? 4 : 0;

  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius}
      outerRadius={outerRadius + grow}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={active ? activeFill : fill}
      stroke="#ffffff"
      strokeWidth={2}
      opacity={dimmed ? 0.35 : 1}
      style={{ cursor: 'pointer', outline: 'none' }}
    />
  );
}

export function SystemDistributionChart({
  className = 'dash-5',
  data,
  totalDatasets,
}: {
  className?: string;
  data?: DistributionRow[];
  totalDatasets?: number;
}) {
  const navigate = useNavigate();
  const { systemDistribution, kpiData } = useCatalogModel();
  const chartData = data ?? systemDistribution;
  const total = totalDatasets ?? kpiData.totalDatasets;
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const activeEntry = activeIndex != null ? chartData[activeIndex] : null;

  const onSliceEnter = useCallback((_: unknown, index: number) => {
    setActiveIndex(index);
  }, []);

  const onSliceLeave = useCallback(() => {
    setActiveIndex(null);
  }, []);

  return (
    <div className={`card donut-card ${className}`}>
      <div className="card-header">
        <div className="card-title chart-card-title">Kaynak Sistem Dağılımı</div>
        <button
          type="button"
          className="card-link-hint card-link-hint-subtle"
          onClick={() => navigate('/catalog')}
        >
          Veri Kataloğu <ExternalLink size={12} />
        </button>
      </div>
      <div className="card-body dash-chart-body dash-chart-compact donut-body-layout">
        <div className="donut-layout-enterprise">
          <div className="donut-chart-wrap">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="50%"
                  outerRadius="94%"
                  paddingAngle={1.25}
                  stroke="#ffffff"
                  strokeWidth={2}
                  shape={(props) => <SliceShape {...props} activeIndex={activeIndex} />}
                  onMouseEnter={onSliceEnter}
                  onMouseLeave={onSliceLeave}
                  onClick={(_, index) => {
                    const entry = chartData[index as number];
                    if (entry?.name === 'Diğer') {
                      navigate('/catalog');
                      return;
                    }
                    if (entry) {
                      navigate(`/catalog?system=${encodeURIComponent(entry.name)}`);
                    } else {
                      navigate('/catalog');
                    }
                  }}
                  style={{ cursor: 'pointer', outline: 'none' }}
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={entry.fill}
                      style={{ outline: 'none', cursor: 'pointer' }}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <strong>{total}</strong>
              <span>Veri Seti</span>
            </div>
            {activeEntry && (
              <div className="donut-hover-card" aria-live="polite">
                <HoverCard
                  title={activeEntry.tooltipTitle}
                  rows={activeEntry.tooltipRows}
                  compact
                />
              </div>
            )}
          </div>

          <div className="system-legend-vertical" role="list" aria-label="Kaynak sistemler">
            {chartData.map((entry, index) => (
              <button
                type="button"
                key={entry.name}
                role="listitem"
                className={`system-legend-row ${activeIndex === index ? 'is-active' : ''} ${
                  activeIndex !== null && activeIndex !== index ? 'is-dimmed' : ''
                }`}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(null)}
                onFocus={() => setActiveIndex(index)}
                onBlur={() => setActiveIndex(null)}
                onClick={() => {
                  if (entry.name === 'Diğer') {
                    navigate('/catalog');
                    return;
                  }
                  navigate(`/catalog?system=${encodeURIComponent(entry.name)}`);
                }}
              >
                <span className="system-legend-swatch" style={{ background: entry.fill }} />
                <span className="system-legend-name" title={entry.name}>
                  {entry.name}
                </span>
                <span className="system-legend-meta">
                  <strong>{entry.value}</strong>
                  <em>%{entry.share}</em>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
