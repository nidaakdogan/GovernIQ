import { createPortal } from 'react-dom';
import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Tooltip } from 'recharts';

export type TooltipTone = 'up' | 'down';

export interface HoverCardRow {
  label: string;
  value: string;
  tone?: TooltipTone;
}

export interface HoverCardContent {
  title: string;
  description?: string;
  rows?: HoverCardRow[];
  hint?: string;
  compact?: boolean;
}

interface TooltipPayloadItem {
  name?: string;
  value?: number | string;
  payload?: {
    name?: string;
    month?: string;
    rate?: number;
    score?: number;
    qualityScore?: number;
    owner?: string;
    lastUpdated?: string;
    risk?: string;
    value?: number;
    sourceSystem?: string;
    share?: number;
    change?: number;
    hint?: string;
    tooltipTitle?: string;
    tooltipDescription?: string;
    tooltipRows?: HoverCardRow[];
  };
}

interface RichTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  valueLabel?: string;
  valueSuffix?: string;
  hint?: string;
}

/** Shared Recharts Tooltip props — body portal so cards never clip tooltips */
export const CHART_TOOLTIP_DEFAULTS = {
  allowEscapeViewBox: { x: true, y: true } as const,
  reverseDirection: { x: true, y: true } as const,
  offset: 16,
  isAnimationActive: false as const,
  wrapperStyle: {
    zIndex: 10000,
    outline: 'none',
    pointerEvents: 'none',
    visibility: 'visible',
  } satisfies CSSProperties,
};

export function HoverCard({
  title,
  description,
  rows = [],
  hint,
  compact = false,
}: HoverCardContent & { compact?: boolean }) {
  const visibleRows = compact ? rows.slice(0, 5) : rows;
  const showDescription = Boolean(description) && (!compact || rows.length <= 5);
  return (
    <div className={`rich-tooltip ${compact ? 'is-compact' : ''}`} role="tooltip">
      <div className="rich-tooltip-title">{title}</div>
      {showDescription && <p className="rich-tooltip-desc">{description}</p>}
      {visibleRows.map((row) => (
        <div className="rich-tooltip-row" key={row.label}>
          <span>{row.label}</span>
          <strong
            className={
              row.tone === 'up' ? 'tooltip-up' : row.tone === 'down' ? 'tooltip-down' : undefined
            }
          >
            {row.value}
          </strong>
        </div>
      ))}
      {!compact && hint && <div className="rich-tooltip-hint">{hint}</div>}
    </div>
  );
}

export function RichTooltip({
  active,
  payload,
  label,
  valueLabel = 'Değer',
  valueSuffix = '',
  hint = 'Detaya Git →',
  compact = false,
}: RichTooltipProps & { compact?: boolean }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  if (row.tooltipRows?.length) {
    return (
      <HoverCard
        title={row.tooltipTitle || label || row.name || ''}
        description={row.tooltipDescription}
        rows={row.tooltipRows}
        hint={compact ? undefined : row.hint ?? hint}
        compact={compact}
      />
    );
  }

  const mainValue = payload[0]?.value ?? row.rate ?? row.value ?? row.score;
  const title = row.tooltipTitle || label || row.name || '';
  const quality = row.qualityScore ?? row.score;
  const footerHint = compact ? undefined : row.hint ?? hint;
  const rows: HoverCardRow[] = [
    {
      label: valueLabel,
      value: `${valueSuffix === '%' ? '%' : ''}${mainValue}${
        valueSuffix && valueSuffix !== '%' ? ` ${valueSuffix}` : ''
      }`,
    },
  ];

  if (row.change != null) {
    rows.push({
      label: 'Önceki Aya Göre',
      value: `${row.change > 0 ? '+' : ''}${row.change} puan`,
      tone: row.change > 0 ? 'up' : row.change < 0 ? 'down' : undefined,
    });
  }
  if (!compact && quality != null && valueLabel !== 'Kalite skoru') {
    rows.push({ label: 'Kalite Skoru', value: `%${quality}` });
  }
  if (!compact && row.risk) rows.push({ label: 'Risk', value: row.risk });
  if (!compact && row.sourceSystem) rows.push({ label: 'Kaynak Sistem', value: row.sourceSystem });
  if (!compact && row.owner) rows.push({ label: 'Veri Sahibi', value: row.owner });
  if (!compact && row.lastUpdated) rows.push({ label: 'Son Güncelleme', value: row.lastUpdated });
  if (row.share != null) rows.push({ label: 'Toplam Oran', value: `%${row.share}` });

  return <HoverCard title={title} rows={rows} hint={footerHint} compact={compact} />;
}

interface ChartTooltipProps {
  content?: ReactElement | ((props: Record<string, unknown>) => ReactNode);
  cursor?: boolean | object;
  shared?: boolean;
}

/** Enterprise tooltip: portals to document.body, escapes viewBox, flips on edges */
export function ChartTooltip({
  content = <RichTooltip />,
  cursor = true,
  shared,
}: ChartTooltipProps) {
  return (
    <Tooltip
      content={content as never}
      cursor={cursor}
      shared={shared}
      portal={typeof document !== 'undefined' ? document.body : undefined}
      allowEscapeViewBox={CHART_TOOLTIP_DEFAULTS.allowEscapeViewBox}
      reverseDirection={CHART_TOOLTIP_DEFAULTS.reverseDirection}
      offset={CHART_TOOLTIP_DEFAULTS.offset}
      isAnimationActive={CHART_TOOLTIP_DEFAULTS.isAnimationActive}
      wrapperStyle={CHART_TOOLTIP_DEFAULTS.wrapperStyle}
    />
  );
}

/** Fixed-position hover card for chart custom shapes that break Recharts Tooltip */
export function FloatingHoverCard({
  x,
  y,
  content,
}: {
  x: number;
  y: number;
  content: HoverCardContent;
}) {
  const tipRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!tipRef.current) return;
    const tip = tipRef.current;
    const rect = tip.getBoundingClientRect();
    let left = x + 16;
    let top = y + 16;
    if (left + rect.width > window.innerWidth - 12) left = x - rect.width - 12;
    if (top + rect.height > window.innerHeight - 12) top = y - rect.height - 12;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }, [x, y]);

  return createPortal(
    <div
      ref={tipRef}
      className="rich-tooltip-portal"
      style={{ left: x + 16, top: y + 16 }}
    >
      <HoverCard {...content} compact={content.compact ?? true} />
    </div>,
    document.body,
  );
}

interface HoverAnchorProps {
  content: HoverCardContent;
  children: (bind: {
    onMouseEnter: (e: React.MouseEvent) => void;
    onMouseMove: (e: React.MouseEvent) => void;
    onMouseLeave: () => void;
  }) => ReactNode;
}

/** DOM hover card for KPI / risk rows — follows cursor, portals to body */
export function HoverAnchor({ content, children }: HoverAnchorProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const tipRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const onMove = useCallback((e: React.MouseEvent) => {
    setPos({ x: e.clientX, y: e.clientY });
    setOpen(true);
  }, []);

  const onLeave = useCallback(() => setOpen(false), []);

  useLayoutEffect(() => {
    if (!open || !tipRef.current) return;
    const tip = tipRef.current;
    const rect = tip.getBoundingClientRect();
    let left = pos.x + 16;
    let top = pos.y + 16;
    if (left + rect.width > window.innerWidth - 12) left = pos.x - rect.width - 12;
    if (top + rect.height > window.innerHeight - 12) top = pos.y - rect.height - 12;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }, [open, pos]);

  return (
    <>
      {children({
        onMouseEnter: onMove,
        onMouseMove: onMove,
        onMouseLeave: onLeave,
      })}
      {open &&
        createPortal(
          <div
            id={id}
            ref={tipRef}
            className="rich-tooltip-portal"
            style={{ left: pos.x + 16, top: pos.y + 16 }}
          >
            <HoverCard {...content} compact={content.compact ?? true} />
          </div>,
          document.body,
        )}
    </>
  );
}
