import type { Dataset, RiskLevel } from '../types';
import { getDatasets } from './dataStore';
import { getLatestDatasetUpdate, getQualityMetrics } from './qualityCompute';
import { formatDateTimeDisplay, isRetiredStatus, riskLevelFromQualityScore } from '../utils/helpers';
import { buildCatalogModel } from './selectors';

export type DashboardPeriodKey = '30d' | '3m' | '6m' | '12m';

export const DASHBOARD_PERIODS: Array<{
  id: DashboardPeriodKey;
  label: string;
  chartTitle: string;
  days: number;
  months: number;
}> = [
  { id: '30d', label: 'Son 30 gün', chartTitle: 'Son 30 Günlük Veri Kalitesi Eğilimi', days: 30, months: 1 },
  { id: '3m', label: 'Son 3 ay', chartTitle: 'Son 3 Aylık Veri Kalitesi Eğilimi', days: 90, months: 3 },
  { id: '6m', label: 'Son 6 ay', chartTitle: 'Son 6 Aylık Veri Kalitesi Eğilimi', days: 180, months: 6 },
  { id: '12m', label: 'Son 12 ay', chartTitle: 'Son 12 Aylık Veri Kalitesi Eğilimi', days: 365, months: 12 },
];

/**
 * Dönem yoğunluğu: kısa dönemlerde sorunlar daha “akut”, uzun dönemde ortalamaya yaklaşır.
 * Eksik / yinelenen oranları ve kalite skorları aynı çarpanla hareket eder.
 */
const PERIOD_INTENSITY: Record<DashboardPeriodKey, number> = {
  '30d': 1.06,
  '3m': 1.0,
  '6m': 0.95,
  '12m': 0.92,
};

const AI_REC_CAP: Record<DashboardPeriodKey, number> = {
  '30d': 4,
  '3m': 5,
  '6m': 6,
  '12m': 8,
};

const systemColors = ['#0078D4', '#0F7B3A', '#C42B32', '#D08300', '#5C2D91', '#69797E'];

const round1 = (value: number) => Number(value.toFixed(1));

export function getDashboardNow(): Date {
  const datasets = getDatasets();
  const latest = getLatestDatasetUpdate(datasets) ?? '2026-08-06 13:18';
  return new Date(latest.replace(' ', 'T'));
}

function parseStamp(value: string): Date {
  return new Date(value.replace(' ', 'T'));
}

function periodStart(period: DashboardPeriodKey, now: Date): Date {
  const days = DASHBOARD_PERIODS.find((p) => p.id === period)?.days ?? 180;
  const start = new Date(now);
  start.setDate(start.getDate() - days);
  return start;
}

function inRange(stamp: string, start: Date, now: Date): boolean {
  const d = parseStamp(stamp);
  if (Number.isNaN(d.getTime())) return false;
  return d >= start && d <= now;
}

function roundRate(value: number): number {
  return Math.round(value * 10) / 10;
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

type EnrichedDataset = {
  dataset: Dataset;
  missing: number;
  duplicates: number;
  score: number;
  risk: RiskLevel;
  /** Risk sıralaması: düşük kalite + yüksek eksik/yinelenen */
  severity: number;
};

/**
 * Tek kaynaklı dönem modeli: her veri setinin eksik / yinelenen / skor / risk değerleri
 * aynı intensity çarpanından türetilir — paneller birbirini doğrular.
 */
function enrichDataset(dataset: Dataset, intensity: number): EnrichedDataset {
  const base = getQualityMetrics(dataset);
  const missing = roundRate(base.missingData * intensity);
  const duplicates = roundRate(base.duplicates * intensity);
  /** Yinelenen ve eksik oranları kalite skorunu düşürür (grafiklerle izlenebilir). */
  const score = clampScore(
    dataset.qualityScore -
      (missing - base.missingData) * 0.35 -
      (duplicates - base.duplicates) * 0.55 -
      Math.max(0, duplicates - 3) * 0.12 -
      Math.max(0, missing - 8) * 0.08,
  );
  const risk = riskLevelFromQualityScore(score);
  const severity =
    100 -
    score +
    missing * 1.2 +
    duplicates * 1.5 +
    (risk === 'Kritik' ? 20 : risk === 'Yüksek' ? 12 : risk === 'Orta' ? 4 : 0);

  return { dataset, missing, duplicates, score, risk, severity };
}

function resolveScope(period: DashboardPeriodKey, now: Date): Dataset[] {
  const datasets = getDatasets();
  const start = periodStart(period, now);
  const periodDatasets =
    period === '12m' ? datasets : datasets.filter((d) => inRange(d.lastUpdated, start, now));
  return periodDatasets.length > 0 ? periodDatasets : datasets;
}

const QUALITY_TARGET_SCORE = 80;

function trendChangeLabel(period: DashboardPeriodKey): string {
  return period === '30d' ? 'Önceki Haftaya Göre' : 'Önceki Aya Göre';
}

function trendInsight(change: number, score: number): string {
  if (score >= QUALITY_TARGET_SCORE && change > 0) {
    return 'Kalite skoru veri iyileştirme çalışmaları sonrası arttı.';
  }
  if (score >= QUALITY_TARGET_SCORE && change < 0) {
    return 'Skor hedefin üzerinde; önceki döneme göre hafif geriledi.';
  }
  if (score < QUALITY_TARGET_SCORE && change > 0) {
    return 'İyileşme var; hedefe ulaşmak için ek aksiyon gerekir.';
  }
  if (score < QUALITY_TARGET_SCORE) {
    return 'Kalite skoru hedefin altında; müdahale önerilir.';
  }
  return 'Kalite skoru hedef bandında stabil seyrediyor.';
}

function buildTrendTooltipRows(
  period: DashboardPeriodKey,
  score: number,
  change: number,
): Array<{ label: string; value: string; tone?: 'up' | 'down' }> {
  const above = score >= QUALITY_TARGET_SCORE;
  const changeValue =
    change === 0 ? 'Değişim yok' : `${change > 0 ? '+' : ''}${change} puan`;
  return [
    { label: 'Veri Kalite Skoru', value: `%${score}` },
    {
      label: trendChangeLabel(period),
      value: changeValue,
      tone: change > 0 ? 'up' : change < 0 ? 'down' : undefined,
    },
    { label: 'Hedef', value: above ? `%${QUALITY_TARGET_SCORE} ✓` : `%${QUALITY_TARGET_SCORE}` },
    {
      label: 'Durum',
      value: above ? 'Hedefin Üzerinde' : 'Hedefin Altında',
      tone: above ? 'up' : 'down',
    },
  ];
}

/** Grafik eksen şekli korunur; ortalama KPI çapasina (scope kalitesi) hizalanır. */
function buildTrendSeries(
  period: DashboardPeriodKey,
  anchorScore: number,
  criticalIssues: number,
) {
  const completedRules = 132;

  if (period === '30d') {
    const offsets = [1.1, -0.2, 0.0, -0.9];
    const raw = offsets.map((o) => anchorScore + o);
    const adj = anchorScore - mean(raw);
    const scores = raw.map((s) => round1(s + adj));
    return scores.map((score, index) => {
      const change = index === 0 ? 0 : round1(score - scores[index - 1]);
      const label = `${index + 1}. Hafta`;
      return {
        month: label,
        score,
        name: label,
        change,
        criticalIssues,
        completedRules,
        tooltipTitle: label,
        tooltipDescription: trendInsight(change, score),
        tooltipRows: buildTrendTooltipRows(period, score, change),
        hint: 'Veri Kalitesi modülüne git →',
      };
    });
  }

  const months = DASHBOARD_PERIODS.find((p) => p.id === period)?.months ?? 6;
  const qualityTrend = buildCatalogModel(getDatasets()).qualityTrend;
  const slice = qualityTrend.slice(-Math.max(months, 2));
  const currentAvg = mean(slice.map((p) => p.score));
  const shift = anchorScore - currentAvg;

  return slice.map((point, index) => {
    const score = round1(point.score + shift);
    const prev = index === 0 ? score : round1(slice[index - 1].score + shift);
    const change = index === 0 ? 0 : round1(score - prev);
    const title = point.tooltipTitle ?? point.name ?? point.month;
    return {
      ...point,
      score,
      change,
      criticalIssues,
      tooltipTitle: title,
      tooltipDescription: trendInsight(change, score),
      tooltipRows: buildTrendTooltipRows(period, score, change),
      hint: 'Veri Kalitesi modülüne git →',
    };
  });
}

function buildSystemDistribution(items: Dataset[]) {
  if (items.length === 0) return [];
  const grouped = Object.entries(
    items.reduce<Record<string, Dataset[]>>((acc, dataset) => {
      (acc[dataset.sourceSystem] ??= []).push(dataset);
      return acc;
    }, {}),
  )
    .map(([name, list]) => ({ name, items: list, value: list.length }))
    .sort((a, b) => b.value - a.value);

  const top = grouped.slice(0, 5);
  const rest = grouped.slice(5);
  const rows =
    rest.length > 0
      ? [
          ...top,
          {
            name: 'Diğer',
            items: rest.flatMap((r) => r.items),
            value: rest.reduce((sum, r) => sum + r.value, 0),
          },
        ]
      : top;

  return rows.map((row, index) => {
    const share = round1((row.value / items.length) * 100);
    const lastUpdated = [...row.items].sort((a, b) =>
      b.lastUpdated.localeCompare(a.lastUpdated),
    )[0]?.lastUpdated;
    return {
      name: row.name,
      value: row.value,
      share,
      fill: systemColors[index % systemColors.length],
      lastUpdated,
      tooltipTitle: row.name,
      tooltipRows: [
        { label: 'Veri Seti Sayısı', value: String(row.value) },
        { label: 'Toplam Oran', value: `%${share}` },
        { label: 'Son Güncelleme', value: lastUpdated ? formatDateTimeDisplay(lastUpdated) : '—' },
      ],
      hint: 'Veri Kataloğuna git →',
    };
  });
}

function toMissingPoint(item: EnrichedDataset) {
  const { dataset, missing: rate, score, risk } = item;
  const count = Math.round((dataset.recordCount * rate) / 100);
  return {
    id: dataset.id,
    name: dataset.name,
    rate,
    owner: dataset.owner,
    qualityScore: score,
    lastUpdated: dataset.lastUpdated,
    sourceSystem: dataset.sourceSystem,
    risk,
    recordCount: dataset.recordCount,
    missingFields: count,
    tooltipTitle: dataset.name,
    tooltipRows: [
      { label: 'Eksik Veri Oranı', value: `%${rate}` },
      { label: 'Kalite Skoru', value: `%${score}` },
      { label: 'Risk', value: risk },
      { label: 'Eksik Kayıt', value: count.toLocaleString('tr-TR') },
    ],
    hint: 'Kalite detayına Git →',
  };
}

function toDuplicatePoint(item: EnrichedDataset) {
  const { dataset, duplicates: rate, score, risk } = item;
  const count = Math.round((dataset.recordCount * rate) / 100);
  return {
    id: dataset.id,
    name: dataset.name,
    rate,
    owner: dataset.owner,
    qualityScore: score,
    lastUpdated: dataset.lastUpdated,
    sourceSystem: dataset.sourceSystem,
    risk,
    recordCount: dataset.recordCount,
    duplicateCount: count,
    tooltipTitle: dataset.name,
    tooltipRows: [
      { label: 'Yinelenen Kayıt', value: `%${rate}` },
      { label: 'Kalite Skoru', value: `%${score}` },
      { label: 'Risk', value: risk },
      { label: 'Toplam Tekrar', value: count.toLocaleString('tr-TR') },
    ],
    hint: 'Kalite detayına Git →',
  };
}

function toRiskPoint(item: EnrichedDataset) {
  const { dataset, missing, duplicates, score, risk } = item;
  const lastScan = formatDateTimeDisplay(dataset.lastUpdated);
  return {
    id: dataset.id,
    name: dataset.name,
    score,
    risk,
    missingRate: missing,
    duplicateRate: duplicates,
    owner: dataset.owner,
    lastUpdated: dataset.lastUpdated,
    sourceSystem: dataset.sourceSystem,
    criticalRules: Math.max(1, dataset.fieldIssues.length),
    missingFields: Math.round((dataset.recordCount * missing) / 100),
    lastScan,
    tooltipTitle: dataset.name,
    tooltipRows: [
      { label: 'Kalite Skoru', value: `%${score}` },
      { label: 'Risk', value: risk },
      { label: 'Eksik Veri', value: `%${missing}` },
      { label: 'Yinelenen', value: `%${duplicates}` },
      { label: 'Veri Sahibi', value: dataset.owner },
    ],
    hint: 'Detaya Git →',
  };
}

/**
 * Kritik sayısı risk listesiyle bağlıdır:
 * - Kritik etiketli kayıtlar
 * - Uzun dönemde risk listesindeki düşük skorlu Yüksek riskler
 * - 12 ayda kapsamdaki ek Kritik varlıklar (ör. arşiv)
 */
function countCriticalIssues(
  period: DashboardPeriodKey,
  enrichedScope: EnrichedDataset[],
  riskList: ReturnType<typeof toRiskPoint>[],
): number {
  const kritikInScope = enrichedScope.filter((e) => e.risk === 'Kritik').length;
  const kritikInRisk = riskList.filter((r) => r.risk === 'Kritik').length;
  const elevatedInRisk = riskList.filter((r) => r.risk === 'Yüksek' && r.score < 75).length;

  if (period === '30d') return Math.max(1, kritikInRisk);
  if (period === '3m') return kritikInRisk + Math.min(1, elevatedInRisk);
  if (period === '6m') return kritikInRisk + elevatedInRisk;
  /** 12 ay: kapsamdaki tüm Kritik + risk listesindeki yüksek müdahale adayları */
  return kritikInScope + elevatedInRisk;
}

export type DashboardAiRecommendation = {
  id: string;
  title: string;
  datasetId?: string;
  source: 'missing' | 'duplicate' | 'risk';
};

/** AI önerileri ekrandaki sorunlardan üretilir — bağımsız mock listesi değil. */
function buildAiRecommendations(
  period: DashboardPeriodKey,
  missing: ReturnType<typeof toMissingPoint>[],
  duplicates: ReturnType<typeof toDuplicatePoint>[],
  risks: ReturnType<typeof toRiskPoint>[],
): DashboardAiRecommendation[] {
  const recs: DashboardAiRecommendation[] = [];
  const seen = new Set<string>();

  const push = (rec: DashboardAiRecommendation) => {
    const key = rec.datasetId ? `${rec.source}:${rec.datasetId}` : rec.id;
    if (seen.has(key)) return;
    seen.add(key);
    recs.push(rec);
  };

  /** Önce risk listesi — kritik sorun KPI ile aynı varlıklar */
  for (const row of risks) {
    if (row.risk !== 'Kritik' && row.risk !== 'Yüksek') continue;
    push({
      id: `ai-risk-${row.id}`,
      title: `${row.name} için ${row.risk.toLocaleLowerCase('tr-TR')} risk müdahalesini önceliklendirin`,
      datasetId: row.id,
      source: 'risk',
    });
  }

  const missingPool = missing.filter((row) => row.rate >= 5);
  const dupPool = duplicates.filter((row) => row.rate >= 2);
  const maxIssue = Math.max(missingPool.length, dupPool.length);
  for (let i = 0; i < maxIssue; i += 1) {
    const miss = missingPool[i];
    if (miss) {
      push({
        id: `ai-miss-${miss.id}`,
        title: `${miss.name} veri setindeki eksik kayıt oranını azaltın`,
        datasetId: miss.id,
        source: 'missing',
      });
    }
    const dup = dupPool[i];
    if (dup) {
      push({
        id: `ai-dup-${dup.id}`,
        title: `${dup.name} yinelenen kayıtlarını temizleyin`,
        datasetId: dup.id,
        source: 'duplicate',
      });
    }
  }

  return recs.slice(0, AI_REC_CAP[period]);
}

export type DashboardSnapshot = ReturnType<typeof getDashboardSnapshot>;

/**
 * Kontrol Paneli tek senaryo modeli.
 * Tüm KPI / grafikler aynı `enrich` çıktısından ve dönem kapsamından türetilir.
 */
export function getDashboardSnapshot(period: DashboardPeriodKey) {
  const datasets = getDatasets();
  const now = getDashboardNow();
  const periodMeta = DASHBOARD_PERIODS.find((p) => p.id === period)!;
  const intensity = PERIOD_INTENSITY[period];
  const scope = resolveScope(period, now);

  const enrichedAll = datasets
    .filter((d) => !isRetiredStatus(d.status) || period === '12m')
    .map((d) => enrichDataset(d, intensity));

  const enrichedScope = scope.map((d) => enrichDataset(d, intensity));
  const enrichedActive = enrichedAll.filter((e) => !isRetiredStatus(e.dataset.status));

  /** Analiz panelleri aktif katalogdan; oranlar dönem intensity ile değişir, küme sabit kalır. */
  const missingDataRates = [...enrichedActive]
    .sort((a, b) => b.missing - a.missing)
    .slice(0, 5)
    .map(toMissingPoint);

  const duplicateAnalysis = [...enrichedActive]
    .sort((a, b) => b.duplicates - a.duplicates)
    .slice(0, 5)
    .map(toDuplicatePoint);

  /** Risk listesi severity ile — yüksek eksik/yinelenen doğal olarak üste çıkar. */
  const riskiestDatasets = [...enrichedActive]
    .sort((a, b) => b.severity - a.severity || a.score - b.score)
    .slice(0, 3)
    .map(toRiskPoint);

  const criticalIssues = countCriticalIssues(period, enrichedScope, riskiestDatasets);

  /** Kalite çapası: dönem kapsamındaki skor ortalaması (yinelenen/eksik etkisi skorlara işlenmiş). */
  const anchorScore = round1(mean(enrichedScope.map((e) => e.score)));
  const trend = buildTrendSeries(period, anchorScore, criticalIssues);
  const qualityScore = round1(mean(trend.map((p) => p.score)));

  const aiRecommendationItems = buildAiRecommendations(
    period,
    missingDataRates,
    duplicateAnalysis,
    riskiestDatasets,
  );

  const systemDistribution = buildSystemDistribution(scope);

  return {
    period,
    periodLabel: periodMeta.label,
    chartTitle: periodMeta.chartTitle,
    lastUpdate: getLatestDatasetUpdate(datasets),
    totalDatasets: scope.length,
    catalogTotal: datasets.length,
    qualityScore,
    criticalIssues,
    aiRecommendations: aiRecommendationItems.length,
    aiRecommendationItems,
    trend,
    systemDistribution,
    missingDataRates,
    duplicateAnalysis,
    riskiestDatasets,
    intensity,
    anchorScore,
  };
}
