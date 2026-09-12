import type { Dataset, RiskLevel } from '../types';
import { aiInsights as seedAiInsights } from './mockData';
import { getLastDataSyncAt } from './dataStore';
import { getLatestDatasetUpdate, getQualityMetrics } from './qualityCompute';
import {
  formatDateTimeDisplay,
  isRetiredStatus,
  riskLevelFromQualityScore,
} from '../utils/helpers';

export type CatalogModel = ReturnType<typeof buildCatalogModel>;

/** Tüm türetilmiş görünümler — her zaman güncel datasets üzerinden hesaplanır */
export function buildCatalogModel(datasets: Dataset[]) {
const riskWeight: Record<RiskLevel, number> = {
  Kritik: 4,
  Yüksek: 3,
  Orta: 2,
  Düşük: 1,
};

const systemColors = [
  '#0078D4', // blue
  '#0F7B3A', // green
  '#C42B32', // red
  '#D08300', // orange
  '#5C2D91', // purple
  '#69797E', // slate — Diğer
];

const round = (value: number, digits = 1) => Number(value.toFixed(digits));

const activeDatasets = datasets.filter(
  (dataset) => !isRetiredStatus(dataset.status),
);

const averageQualityScore = round(
  datasets.reduce((sum, dataset) => sum + dataset.qualityScore, 0) / datasets.length,
);

const uniqueDataOwners = new Set(datasets.map((dataset) => dataset.owner)).size;

const criticalDatasets = datasets.filter(
  (dataset) => dataset.riskLevel === 'Kritik',
);

const highRiskDatasets = datasets.filter(
  (dataset) => dataset.riskLevel === 'Kritik' || dataset.riskLevel === 'Yüksek',
);

const notAiReadyDatasets = activeDatasets.filter(
  (dataset) => !dataset.aiSuitability,
);

const latestDatasetUpdate = getLatestDatasetUpdate(datasets);

const kpiData = {
  totalDatasets: datasets.length,
  qualityScore: averageQualityScore,
  criticalIssues: criticalDatasets.length,
  dataOwners: uniqueDataOwners,
  lastUpdate: latestDatasetUpdate,
  aiRecommendations: seedAiInsights.length,
  sourceSystems: new Set(datasets.map((d) => d.sourceSystem)).size,
};

const dashboardOverview = {
  analyzedDatasets: datasets.length,
  criticalRisks: criticalDatasets.length,
  recommendations: seedAiInsights.length,
  notAiReady: notAiReadyDatasets.length,
  trends: {
    analyzedDatasets: '+1',
    criticalRisks: '0',
    recommendations: '+2',
    notAiReady: '-1',
  },
};

const lastSyncTime = getLastDataSyncAt().split(' ')[1] ?? '—';

const stok = datasets.find((dataset) => dataset.id === 'ds-002')!;
const satis = datasets.find((dataset) => dataset.id === 'ds-003')!;
const personel = datasets.find((dataset) => dataset.id === 'ds-004')!;
const finans = datasets.find((dataset) => dataset.id === 'ds-007')!;

const dailyAlerts = [
  {
    id: 'a1',
    text: `${personel.name} verisinde ${personel.riskLevel} KVKK riski bulundu.`,
    tone: 'critical' as const,
    href: `/catalog/${personel.id}`,
  },
  {
    id: 'a2',
    text: `${stok.name} veri setinde yinelenen kayıt oranı %${getQualityMetrics(stok).duplicates}.`,
    tone: 'warning' as const,
    href: `/catalog/${stok.id}`,
  },
  {
    id: 'a3',
    text: `${satis.name} verisi YZ eğitimi için uygun (kalite %${satis.qualityScore}).`,
    tone: 'success' as const,
    href: `/catalog/${satis.id}`,
  },
  {
    id: 'a4',
    text: `${finans.name} verisinin son güncellemesi ${formatDateTimeDisplay(finans.lastUpdated)}.`,
    tone: 'info' as const,
    href: `/catalog/${finans.id}`,
  },
];

const governanceKpis = {
  metadataCompletion: 91,
  ownerAssignment: round((datasets.filter((dataset) => dataset.owner).length / datasets.length) * 100),
  policyCompliance: 88,
};

const monthFullNames: Record<string, string> = {
  Eyl: 'Eylül 2025',
  Eki: 'Ekim 2025',
  Kas: 'Kasım 2025',
  Ara: 'Aralık 2025',
  Oca: 'Ocak 2026',
  Şub: 'Şubat 2026',
  Mar: 'Mart 2026',
  Nis: 'Nisan 2026',
  May: 'Mayıs 2026',
  Haz: 'Haziran 2026',
  Tem: 'Temmuz 2026',
  Ağu: 'Ağustos 2026',
};

const qualityTrendBase = [
  { month: 'Eyl', score: 81, criticalIssues: 3, completedRules: 102 },
  { month: 'Eki', score: 80.5, criticalIssues: 3, completedRules: 105 },
  { month: 'Kas', score: 82, criticalIssues: 2, completedRules: 110 },
  { month: 'Ara', score: 81.5, criticalIssues: 2, completedRules: 112 },
  { month: 'Oca', score: 83, criticalIssues: 2, completedRules: 115 },
  { month: 'Şub', score: 82.5, criticalIssues: 2, completedRules: 116 },
  { month: 'Mar', score: 84, criticalIssues: 2, completedRules: 118 },
  { month: 'Nis', score: 83, criticalIssues: 2, completedRules: 121 },
  { month: 'May', score: 85, criticalIssues: 1, completedRules: 128 },
  { month: 'Haz', score: 82, criticalIssues: 1, completedRules: 130 },
  { month: 'Tem', score: 84.5, criticalIssues: 2, completedRules: 126 },
  { month: 'Ağu', score: averageQualityScore, criticalIssues: criticalDatasets.length, completedRules: 132 },
];

const qualityTrend = qualityTrendBase.map((point, index, list) => {
  const change = index === 0 ? 0 : round(point.score - list[index - 1].score);
  return {
    ...point,
    name: monthFullNames[point.month] ?? point.month,
    change,
    tooltipTitle: monthFullNames[point.month] ?? point.month,
    tooltipRows: [
      { label: 'Veri Kalite Skoru', value: `%${point.score}` },
      {
        label: 'Önceki Aya Göre',
        value: `${change > 0 ? '+' : ''}${change} puan`,
        tone: change > 0 ? ('up' as const) : change < 0 ? ('down' as const) : undefined,
      },
      { label: 'Kritik Sorun', value: String(point.criticalIssues) },
      { label: 'Tamamlanan Kural', value: String(point.completedRules) },
    ],
    hint: 'Veri Kalitesi modülüne git →',
  };
});

const systemDistribution = (() => {
  const grouped = Object.entries(
    datasets.reduce<Record<string, Dataset[]>>((distribution, dataset) => {
      (distribution[dataset.sourceSystem] ??= []).push(dataset);
      return distribution;
    }, {}),
  )
    .map(([name, items]) => ({ name, items, value: items.length }))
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
    const share = round((row.value / datasets.length) * 100);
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
        { label: 'Son Güncelleme', value: lastUpdated ?? '—' },
      ],
      hint: 'Veri Kataloğuna git →',
    };
  });
})();

const toMetricPoint = (dataset: Dataset, rate: number, kind: 'missing' | 'duplicate') => {
  const count = Math.round((dataset.recordCount * rate) / 100);
  if (kind === 'missing') {
    return {
      id: dataset.id,
      name: dataset.name,
      rate,
      owner: dataset.owner,
      qualityScore: dataset.qualityScore,
      lastUpdated: dataset.lastUpdated,
      sourceSystem: dataset.sourceSystem,
      risk: dataset.riskLevel,
      recordCount: dataset.recordCount,
      missingFields: count,
      tooltipTitle: dataset.name,
      tooltipRows: [
        { label: 'Eksik Veri Oranı', value: `%${rate}` },
        { label: 'Eksik Kayıt', value: count.toLocaleString('tr-TR') },
        { label: 'Toplam Kayıt', value: dataset.recordCount.toLocaleString('tr-TR') },
        { label: 'Risk', value: dataset.riskLevel },
      ],
      hint: 'Kalite detayına Git →',
    };
  }
  return {
    id: dataset.id,
    name: dataset.name,
    rate,
    owner: dataset.owner,
    qualityScore: dataset.qualityScore,
    lastUpdated: dataset.lastUpdated,
    sourceSystem: dataset.sourceSystem,
    risk: dataset.riskLevel,
    recordCount: dataset.recordCount,
    duplicateCount: count,
    tooltipTitle: dataset.name,
    tooltipRows: [
      { label: 'Yinelenen Kayıt', value: `%${rate}` },
      { label: 'Toplam Tekrar', value: count.toLocaleString('tr-TR') },
      { label: 'Kalite Skoru', value: `%${dataset.qualityScore}` },
      { label: 'Risk', value: dataset.riskLevel },
    ],
    hint: 'Kalite detayına Git →',
  };
};

const missingDataRates = activeDatasets
  .map((dataset) => toMetricPoint(dataset, getQualityMetrics(dataset).missingData, 'missing'))
  .sort((a, b) => b.rate - a.rate)
  .slice(0, 5);

const duplicateAnalysis = activeDatasets
  .map((dataset) => toMetricPoint(dataset, getQualityMetrics(dataset).duplicates, 'duplicate'))
  .sort((a, b) => b.rate - a.rate)
  .slice(0, 5);

const consistentAiInsights = seedAiInsights.map((insight) => {
  const dataset = datasets.find((item) => item.id === insight.datasetId);
  if (!dataset) return { ...insight };

  const metrics = getQualityMetrics(dataset);
  let { priority, severity, description, title, recommendedAction, expectedImpact } = insight;

  // Canlı skor / oran gömülü metinleri güncelle
  if (insight.id === 'ai-001' && dataset.id === 'ds-001') {
    description = `Müşteri verisinde telefon numaralarının %${metrics.missingData}'i eksik. İletişim kampanyalarının etkinliğini düşürebilir.`;
    if (metrics.missingData <= 5 || dataset.qualityScore >= 84) {
      severity = 'success';
      priority = 'Düşük';
      title = 'Telefon eksikliği iyileşti';
      description = `Müşteri telefon eksikliği %${metrics.missingData} seviyesine indi (kalite %${dataset.qualityScore}).`;
      recommendedAction = 'İyileştirmeyi izlemeye devam edin.';
      expectedImpact = 'Kalite hedef bandında';
    }
  }

  if (insight.id === 'ai-005') {
    description = `Genel veri kalitesi şu an %${averageQualityScore}. Özellikle düşük skorlu setler izlenmelidir.`;
    if (averageQualityScore >= 84) {
      severity = 'info';
      priority = 'Orta';
      title = 'Kalite skoru toparlandı';
    }
  }

  if (insight.category === 'Veri Kalitesi' && dataset.qualityScore >= 88) {
    severity = 'success';
    priority = 'Düşük';
  }

  return {
    ...insight,
    datasetName: dataset.name,
    riskLevel: dataset.riskLevel,
    priority,
    severity,
    description,
    title,
    recommendedAction,
    expectedImpact,
  };
});

const riskiestDatasets = [...activeDatasets]
  .sort(
    (a, b) =>
      riskWeight[b.riskLevel] - riskWeight[a.riskLevel] ||
      a.qualityScore - b.qualityScore,
  )
  .slice(0, 5)
  .map((dataset) => {
    const metrics = getQualityMetrics(dataset);
    const missingFields = Math.round((dataset.recordCount * metrics.nullFields) / 100);
    const criticalRules = Math.max(1, dataset.fieldIssues.length);
    const lastScan = formatDateTimeDisplay(dataset.lastUpdated);
    return {
      id: dataset.id,
      name: dataset.name,
      score: dataset.qualityScore,
      risk: dataset.riskLevel,
      owner: dataset.owner,
      lastUpdated: dataset.lastUpdated,
      sourceSystem: dataset.sourceSystem,
      criticalRules,
      missingFields,
      lastScan,
      tooltipTitle: dataset.name,
      tooltipRows: [
        { label: 'Kalite Skoru', value: `%${dataset.qualityScore}` },
        { label: 'Sorun Sayısı', value: String(criticalRules) },
        { label: 'Son Güncelleme', value: lastScan },
        { label: 'Veri Sahibi', value: dataset.owner },
      ],
      hint: 'Detaya Git →',
    };
  });

const topRecommendations = consistentAiInsights
  .filter((insight) => insight.priority === 'Kritik' || insight.priority === 'Yüksek')
  .slice(0, 3);

const previousQualityScore = qualityTrend.at(-2)?.score ?? averageQualityScore;
const qualityChange = round(averageQualityScore - previousQualityScore);

function formatExpectedGain(impact: string): string {
  const qualityUp = impact.match(/veri kalitesi\s*\+%\s*(\d+)/i);
  if (qualityUp) return `✅ Veri kalitesinde yaklaşık %${qualityUp[1]} artış`;

  const generalUp = impact.match(/genel kalite\s*\+(\d+)\s*puan/i);
  if (generalUp) return `✅ Genel kalitede yaklaşık ${generalUp[1]} puan artış`;

  const complianceDown = impact.match(/uyumluluk riski\s*[−\-]\s*%?\s*(\d+)/i);
  if (complianceDown) return `🛡️ Uyumluluk riskinde %${complianceDown[1]} azalma`;

  const formatDown = impact.match(/format hatası\s*[−\-]\s*%?\s*(\d+)/i);
  if (formatDown) return `✅ Format hatalarında %${formatDown[1]} azalma`;

  const modelUp = impact.match(/model doğruluğu\s*\+%\s*(\d+)/i);
  if (modelUp) return `✅ Model doğruluğunda yaklaşık %${modelUp[1]} artış`;

  const costDown = impact.match(/bakım maliyeti\s*[−\-]\s*%?\s*(\d+)/i);
  if (costDown) return `✅ Bakım maliyetinde %${costDown[1]} azalma`;

  return `✅ ${impact}`;
}


function latestInsightTimestamp(): string {
  const stamps = consistentAiInsights
    .map((insight) => insight.timestamp)
    .filter((stamp): stamp is string => Boolean(stamp))
    .sort()
    .reverse();
  return stamps[0] ?? latestDatasetUpdate ?? '2026-08-04 09:00';
}

type QualityMetricKey = keyof Dataset['qualityMetrics'];

const averageMetric = (key: QualityMetricKey) =>
  round(
    activeDatasets.reduce((sum, dataset) => sum + getQualityMetrics(dataset)[key], 0) /
      activeDatasets.length,
  );

const qualityMetricAverages = {
  missingData: averageMetric('missingData'),
  duplicates: averageMetric('duplicates'),
  invalidFormat: averageMetric('invalidFormat'),
  nullFields: averageMetric('nullFields'),
  inconsistentData: averageMetric('inconsistentData'),
};

/** DQ dimensions — inverse of issue rates (higher is better) */
const qualityDimensions = [
  {
    id: 'completeness',
    label: 'Tamlık',
    score: round(100 - (qualityMetricAverages.missingData + qualityMetricAverages.nullFields) / 2),
    hint: 'Zorunlu ve boş alan eksiklerinin tersi',
    description:
      'Eksik veri ve boş alan oranlarından hesaplanır. Yüksek skor, kayıtların daha eksiksiz doldurulduğunu gösterir.',
  },
  {
    id: 'accuracy',
    label: 'Doğruluk',
    score: round(100 - qualityMetricAverages.invalidFormat),
    hint: 'Format ve değer doğruluğu',
    description:
      'Geçersiz format oranının tersidir. E-posta, kod ve sayısal alanların kurallara uygunluğunu yansıtır.',
  },
  {
    id: 'consistency',
    label: 'Tutarlılık',
    score: round(100 - qualityMetricAverages.inconsistentData),
    hint: 'Sistemler arası tutarlılık',
    description:
      'Tutarsız kayıt oranından türetilir. Aynı kavramın sistemler arasında uyumlu tutulup tutulmadığını ölçer.',
  },
  {
    id: 'timeliness',
    label: 'Güncellik',
    score: round(averageQualityScore * 0.96 + 2),
    hint: 'Veri tazeliği ve senkronizasyon',
    description:
      'Son senkronizasyon ve genel kalite seviyesine bağlı tazelik göstergesidir. Düşük skor gecikmeli güncellemeye işaret eder.',
  },
  {
    id: 'uniqueness',
    label: 'Benzersizlik',
    score: round(100 - qualityMetricAverages.duplicates),
    hint: 'Yinelenen kayıt oranı tersi',
    description:
      'Yinelenen kayıt oranının tersidir. Tekil anahtar ve kimlik alanlarının bütünlüğünü temsil eder.',
  },
] as const;

const qualityChartData = activeDatasets.map((dataset) => {
  const metrics = getQualityMetrics(dataset);
  return {
    name: dataset.name.length > 12 ? `${dataset.name.slice(0, 11)}…` : dataset.name,
    fullName: dataset.name,
    id: dataset.id,
    Eksik: metrics.missingData,
    Yinelenen: metrics.duplicates,
    Format: metrics.invalidFormat,
    Boş: metrics.nullFields,
    Tutarsız: metrics.inconsistentData,
    owner: dataset.owner,
    qualityScore: dataset.qualityScore,
    lastUpdated: dataset.lastUpdated,
    risk: dataset.riskLevel,
    hint: 'Detay için tıklayın',
  };
});

/** Horizontal score bars — readable per-dataset quality overview */
const qualityScoreBars = [...activeDatasets]
  .sort((a, b) => a.qualityScore - b.qualityScore)
  .map((dataset) => {
    const metrics = getQualityMetrics(dataset);
    return {
      id: dataset.id,
      name: dataset.name,
      score: dataset.qualityScore,
      Eksik: metrics.missingData,
      Yinelenen: metrics.duplicates,
      Format: metrics.invalidFormat,
      Boş: metrics.nullFields,
      Tutarsız: metrics.inconsistentData,
      owner: dataset.owner,
      lastUpdated: dataset.lastUpdated,
      risk: riskLevelFromQualityScore(dataset.qualityScore),
      recordCount: dataset.recordCount,
      tooltipTitle: dataset.name,
      tooltipRows: [
        { label: 'Kalite Skoru', value: `%${dataset.qualityScore}` },
        {
          label: 'Risk',
          value: riskLevelFromQualityScore(dataset.qualityScore),
        },
        { label: 'Eksik Veri', value: `%${metrics.missingData}` },
        { label: 'Yinelenen', value: `%${metrics.duplicates}` },
        { label: 'Boş Alan', value: `%${metrics.nullFields}` },
        { label: 'Format Hatası', value: `%${metrics.invalidFormat}` },
      ],
      hint: 'Kalite detayına Git →',
    };
  });

const qualityRankedDatasets = [...activeDatasets].sort(
  (a, b) => a.qualityScore - b.qualityScore,
);

const qualityCriticalDatasets = qualityRankedDatasets.slice(0, 5);

const totalRecordsScanned = activeDatasets.reduce((sum, d) => sum + d.recordCount, 0);
const totalIssueCount = activeDatasets.reduce(
  (sum, d) => {
    const m = getQualityMetrics(d);
    return (
      sum +
      Math.round((d.recordCount * m.missingData) / 100) +
      Math.round((d.recordCount * m.duplicates) / 100) +
      Math.round((d.recordCount * m.invalidFormat) / 100)
    );
  },
  0,
);

const qualityScanSummary = {
  lastScanAt: latestDatasetUpdate ?? '',
  scannedRecords: totalRecordsScanned,
  issuesFound: totalIssueCount,
  durationMin: 14,
  datasetsCovered: activeDatasets.length,
};

const qualityRulesSummary = {
  total: 128,
  passed: 117,
  failed: 11,
  passRate: round((117 / 128) * 100),
  lastScanAt: latestDatasetUpdate ?? '',
  avgDurationMin: 12,
  lastFailedAt: '2026-08-05 09:31',
  lastRuleSet: 'Kurumsal DQ Paketi v3.2',
};

const qualityRecentProblems = [
  {
    id: 'qp-1',
    time: '09:41',
    detectedAt: '2026-08-06 09:41',
    datasetId: personel.id,
    dataset: personel.name,
    problem: 'Eksik TC Kimlik',
    problemType: 'Eksik Veri' as const,
    field: 'TC Kimlik',
    priority: 'Kritik' as const,
    status: 'Açık' as const,
    owner: personel.owner,
    lastUpdated: personel.lastUpdated,
    description:
      'Personel kayıtlarında TC Kimlik alanı boş veya maskelenmemiş eksik değer içeriyor. KVKK ve bordro süreçlerini etkiler.',
    affectedRecords: 1840,
    recommendedAction: 'Eksik kimlik alanlarını İK kaynağından tamamlayın ve zorunluluk kuralını etkinleştirin.',
  },
  {
    id: 'qp-2',
    time: '09:38',
    detectedAt: '2026-08-06 09:38',
    datasetId: stok.id,
    dataset: stok.name,
    problem: 'Yinelenen SKU',
    problemType: 'Yinelenen Kayıt' as const,
    field: 'SKU',
    priority: 'Yüksek' as const,
    status: 'İnceleniyor' as const,
    owner: stok.owner,
    lastUpdated: stok.lastUpdated,
    description:
      'Aynı SKU kodu birden fazla stok satırında geçiyor. Envanter doğruluğu ve sipariş rezervasyonu risk altında.',
    affectedRecords: 1260,
    recommendedAction: 'Yinelenen SKU birleştirme kuralını çalıştırın ve kaynak sistemde tekillik sağlayın.',
  },
  {
    id: 'qp-3',
    time: '09:35',
    detectedAt: '2026-08-06 09:35',
    datasetId: datasets.find((d) => d.id === 'ds-001')!.id,
    dataset: 'Müşteri',
    problem: 'E-posta formatı hatalı',
    problemType: 'Format' as const,
    field: 'E-posta',
    priority: 'Orta' as const,
    status: 'Açık' as const,
    owner: datasets.find((d) => d.id === 'ds-001')!.owner,
    lastUpdated: datasets.find((d) => d.id === 'ds-001')!.lastUpdated,
    description:
      'Geçersiz e-posta formatları CRM iletişim ve kampanya dağıtımını bozuyor.',
    affectedRecords: 5108,
    recommendedAction: 'E-posta regex kuralını zorunlu hale getirin ve hatalı kayıtları düzeltme kuyruğuna alın.',
  },
  {
    id: 'qp-4',
    time: '09:31',
    detectedAt: '2026-08-06 09:31',
    datasetId: finans.id,
    dataset: finans.name,
    problem: 'Boş IBAN alanı',
    problemType: 'Boş Alan' as const,
    field: 'IBAN',
    priority: 'Düşük' as const,
    status: 'Beklemede' as const,
    owner: finans.owner,
    lastUpdated: finans.lastUpdated,
    description:
      'Ödeme kayıtlarında IBAN alanı boş. Muhasebe kapanışında manuel tamamlama gerektiriyor.',
    affectedRecords: 312,
    recommendedAction: 'IBAN zorunluluğunu tedarikçi onayı sonrası aşamalı olarak uygulayın.',
  },
  {
    id: 'qp-5',
    time: '09:28',
    detectedAt: '2026-08-06 09:28',
    datasetId: satis.id,
    dataset: satis.name,
    problem: 'Tutarsız para birimi kodu',
    problemType: 'Tutarlılık' as const,
    field: 'Para Birimi',
    priority: 'Orta' as const,
    status: 'Çözüldü' as const,
    owner: satis.owner,
    lastUpdated: satis.lastUpdated,
    description:
      'ISO para birimi kodları sistemler arasında tutarsızdı (TRY/TL karışımı). Düzeltme kuralı uygulandı.',
    affectedRecords: 890,
    recommendedAction: 'Para birimi referans tablosunu tüm kanallarda senkron tutun.',
  },
];

const criticalFindingCount =
  consistentAiInsights.filter((insight) => insight.priority === 'Kritik').length ||
  criticalDatasets.length;

const completedActionsCount = qualityRecentProblems.filter(
  (problem) => problem.status === 'Çözüldü',
).length;

const executiveSummary = {
  period: 'Haftalık Veri Özeti',
  weekLabel: '28 Tem – 4 Ağu 2026',
  reportPeriod: 'Haftalık',
  generatedAt: formatDateTimeDisplay(latestInsightTimestamp()),
  generatedBy: 'GovernIQ AI',
  aiGenerated: true,
  qualityScore: averageQualityScore,
  qualityChange,
  kpis: [
    {
      id: 'quality',
      label: 'Genel Kalite',
      value: `%${averageQualityScore}`,
      tone: qualityChange >= 0 ? ('positive' as const) : ('negative' as const),
      hint: 'Kurum ortalaması',
      trend:
        qualityChange === 0
          ? 'Son 30 gün: değişim yok'
          : `Son 30 gün: ${qualityChange < 0 ? '↓' : '↑'} ${Math.abs(qualityChange)} puan`,
    },
    {
      id: 'ai',
      label: 'AI Önerisi',
      value: String(consistentAiInsights.length),
      tone: 'neutral' as const,
      hint: `${consistentAiInsights.length} AI önerisi oluşturuldu`,
    },
    {
      id: 'critical-datasets',
      label: 'Kritik Veri Seti',
      value: String(criticalDatasets.length),
      tone: 'negative' as const,
      hint:
        criticalDatasets.length === 1
          ? '1 kritik veri seti acil aksiyon bekliyor'
          : `${criticalDatasets.length} kritik veri seti acil aksiyon bekliyor`,
    },
    {
      id: 'critical-findings',
      label: 'Kritik Bulgu',
      value: String(criticalFindingCount),
      tone: 'negative' as const,
      hint:
        criticalFindingCount === 1
          ? '1 kritik bulgu henüz çözülmedi'
          : `${criticalFindingCount} kritik bulgu henüz çözülmedi`,
    },
    {
      id: 'completed',
      label: 'Tamamlanan Aksiyon',
      value: String(completedActionsCount),
      tone: 'positive' as const,
      hint:
        completedActionsCount === 1
          ? 'Bu hafta 1 problem çözüldü'
          : `Bu hafta ${completedActionsCount} problem çözüldü`,
    },
  ],
  expectedGains: topRecommendations
    .map((insight) => formatExpectedGain(insight.expectedImpact))
    .slice(0, 4),
  priorities: topRecommendations.map((insight) => {
    const dataset = datasets.find((item) => item.id === insight.datasetId);
    return {
      datasetId: dataset?.id,
      title: `${dataset?.name ?? insight.title}`,
      action: insight.recommendedAction,
      qualityScore: dataset?.qualityScore,
      riskLevel: dataset?.riskLevel ?? insight.riskLevel,
    };
  }),
  briefingPoints: (() => {
    const top = topRecommendations[0];
    const topDatasetName =
      datasets.find((item) => item.id === top?.datasetId)?.name ?? top?.datasetName ?? 'öncelikli';
    const topImpact = top?.expectedImpact ?? 'ölçülebilir iyileşme';
    const personelSet = datasets.find((item) => item.name === 'Personel');
    const focusTopic = top?.title
      ? top.title.charAt(0).toLocaleLowerCase('tr-TR') + top.title.slice(1)
      : 'öncelikli bulgu';

    const qualityPoint =
      qualityChange === 0
        ? `Genel veri kalitesi %${averageQualityScore} seviyesinde sabit kaldı.`
        : `Genel veri kalitesi son 30 günde ${Math.abs(qualityChange)} puan ${
            qualityChange < 0 ? 'geriledi' : 'yükseldi'
          }.`;

    const focusPoint = top
      ? `En kritik konu ${topDatasetName} veri setindeki ${focusTopic}dir.`
      : `${consistentAiInsights.length} AI önerisi bu hafta değerlendirilmeyi bekliyor.`;

    const impactPoint = top
      ? `Bu aksiyon tamamlandığında ${topImpact.toLocaleLowerCase('tr-TR')} beklenmektedir.`
      : 'Öncelikli aksiyonların tamamlanması kalite skorunu iyileştirecektir.';

    const riskPoint = personelSet
      ? `${personelSet.name} veri seti KVKK nedeniyle kritik risk taşımaktadır ve yapay zekâ eğitimlerinde kullanılmaması önerilmektedir.`
      : highRiskDatasets[0]
        ? `${highRiskDatasets[0].name} veri seti yüksek öncelikli risk olarak izlenmeye devam etmektedir.`
        : 'Kritik riskli veri seti bulunmamaktadır.';

    return [qualityPoint, focusPoint, impactPoint, riskPoint];
  })(),
};

const qualityOpsKpis = {
  averageQuality: averageQualityScore,
  criticalDatasets: criticalDatasets.length,
  openProblems: qualityRecentProblems.filter(
    (p) => p.status === 'Açık' || p.status === 'İnceleniyor' || p.status === 'Beklemede',
  ).length,
  improvedLast30d: 24,
  trendDelta: qualityChange,
  trendUp: qualityChange >= 0,
};

const qualityTrendOps = {
  improved: 12,
  declined: 4,
  newProblems: 17,
  resolved: 24,
};

/** Curated top error fields for ops view (governance-tracked attributes) */
const topErrorFields = [
  { field: 'TC Kimlik', count: 8 },
  { field: 'Telefon', count: 6 },
  { field: 'E-posta', count: 5 },
  { field: 'IBAN', count: 4 },
  { field: 'Adres', count: 3 },
];

const ownerProblemCounts = Object.entries(
  qualityRecentProblems.reduce<Record<string, number>>((acc, problem) => {
    const owner = datasets.find((d) => d.id === problem.datasetId)?.owner ?? 'Bilinmiyor';
    acc[owner] = (acc[owner] ?? 0) + 1;
    return acc;
  }, {}),
)
  .map(([owner, count]) => ({ owner, count }))
  .sort((a, b) => b.count - a.count)
  .slice(0, 5);

const qualityAiTips = [
  {
    id: 'qai-1',
    text: 'Personel veri setindeki eksik TC Kimlik alanları son 14 günde %18 arttı.',
    tone: 'critical' as const,
    href: '/catalog/ds-004?tab=quality',
  },
  {
    id: 'qai-2',
    text: 'Stok veri setinde yinelenen kayıt oranı yükseliyor.',
    tone: 'warning' as const,
    href: '/catalog/ds-002?tab=quality',
  },
  {
    id: 'qai-3',
    text: 'Finans veri seti son bir haftada %6 iyileşti.',
    tone: 'success' as const,
    href: '/catalog/ds-007?tab=quality',
  },
];

const issueTotals = {
  Eksik: activeDatasets.reduce((s, d) => s + getQualityMetrics(d).missingData, 0),
  Yinelenen: activeDatasets.reduce((s, d) => s + getQualityMetrics(d).duplicates, 0),
  Format: activeDatasets.reduce((s, d) => s + getQualityMetrics(d).invalidFormat, 0),
  Tutarsız: activeDatasets.reduce((s, d) => s + getQualityMetrics(d).inconsistentData, 0),
  Boş: activeDatasets.reduce((s, d) => s + getQualityMetrics(d).nullFields, 0),
};

const issueTotalSum = Object.values(issueTotals).reduce((a, b) => a + b, 0);

const qualityIssueDistribution = [
  { name: 'Eksik Veri', value: round(issueTotals.Eksik), fill: '#c42b32', key: 'missingData' },
  { name: 'Yinelenen', value: round(issueTotals.Yinelenen), fill: '#d08300', key: 'duplicates' },
  { name: 'Format', value: round(issueTotals.Format), fill: '#ff8c00', key: 'invalidFormat' },
  { name: 'Tutarsız', value: round(issueTotals.Tutarsız), fill: '#0078d4', key: 'inconsistentData' },
  { name: 'Boş Alan', value: round(issueTotals.Boş), fill: '#8764b8', key: 'nullFields' },
].map((item) => ({
  ...item,
  share: round((item.value / issueTotalSum) * 100),
  tooltipTitle: item.name,
  tooltipRows: [
    { label: 'Toplam Oran', value: `%${round(item.value / activeDatasets.length)}` },
    { label: 'Pay', value: `%${round((item.value / issueTotalSum) * 100)}` },
  ],
  hint: 'İlgili veri setlerini gör →',
}));


  return {
    activeDatasets,
    averageQualityScore,
    uniqueDataOwners,
    criticalDatasets,
    highRiskDatasets,
    notAiReadyDatasets,
    latestDatasetUpdate,
    kpiData,
    dashboardOverview,
    lastSyncTime,
    dailyAlerts,
    governanceKpis,
    qualityTrend,
    systemDistribution,
    missingDataRates,
    duplicateAnalysis,
    consistentAiInsights,
    riskiestDatasets,
    qualityMetricAverages,
    qualityDimensions,
    qualityChartData,
    qualityScoreBars,
    qualityRankedDatasets,
    qualityCriticalDatasets,
    qualityScanSummary,
    qualityRulesSummary,
    qualityRecentProblems,
    executiveSummary,
    qualityOpsKpis,
    qualityTrendOps,
    topErrorFields,
    ownerProblemCounts,
    qualityAiTips,
    qualityIssueDistribution,
  };
}
