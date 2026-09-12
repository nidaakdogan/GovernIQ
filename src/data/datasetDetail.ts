import { formatNumber } from '../utils/helpers';
import type {
  AiUsageVerdict,
  ChangeHistoryEntry,
  DataPolicy,
  Dataset,
  GlossaryEntry,
  LineageEdge,
  LineageFlow,
  LineageNode,
  QualityMetrics,
  QualityRuleStatus,
  Sensitivity,
  SchemaColumn,
} from '../types';
import { dataPolicies } from './mockData';
import { getDatasetHistoryExtras, getDatasets } from './dataStore';
import {
  ISSUE_TO_METRIC,
  QUALITY_SCORE_HOVER,
  computeQualityMetrics,
  computeQualityScore,
  resolveIssueStats,
} from './qualityCompute';
import { buildCatalogModel } from './selectors';

export { QUALITY_SCORE_HOVER, computeQualityScore };

const QUALITY_TARGETS = {
  missingData: 5,
  duplicates: 2,
  invalidFormat: 2,
  nullFields: 5,
  inconsistentData: 3,
} as const;

const METRIC_TAG_LABELS: Record<string, string> = {
  'Eksik veri': 'Eksik Veri',
  'Yinelenen kayıt': 'Yinelenen Kayıt',
  'Format hatası': 'Format Hatası',
  'Boş alan': 'Boş Alan',
  'Tutarsız kayıt': 'Tutarsız Veri',
};

export const QUALITY_METRIC_RULES: Record<
  keyof QualityMetrics,
  { label: string; rule: string }
> = {
  missingData: {
    label: 'Eksik veri',
    rule: 'Zorunlu alanı boş olan kayıt sayısı ÷ toplam kayıt × 100',
  },
  duplicates: {
    label: 'Yinelenen kayıt',
    rule: 'Tekrarlayan kayıt sayısı ÷ toplam kayıt × 100',
  },
  invalidFormat: {
    label: 'Format hatası',
    rule: 'Format kuralına uymayan kayıt sayısı ÷ toplam kayıt × 100',
  },
  nullFields: {
    label: 'Boş alan',
    rule: 'Beklenen alanı boş olan kayıt sayısı ÷ toplam kayıt × 100',
  },
  inconsistentData: {
    label: 'Tutarsız veri',
    rule: 'Tutarlılık kuralını ihlal eden kayıt sayısı ÷ toplam kayıt × 100',
  },
};

export type QualityRuleRow = {
  label: string;
  value: number;
  target: number;
  status: QualityRuleStatus;
  tone: 'success' | 'warning' | 'danger';
  rule: string;
};

export type CriticalProblem = {
  field: string;
  label: string;
  records: number;
  percent: number;
  metric: string;
  metricLabel: string;
  key: string;
};

export type RecommendedAction = {
  id: string;
  text: string;
  /** İlişkili problem anahtarı (field+metric) — kalite sekmesinde vurgulanır */
  problemKey?: string;
  /** AI / politika aksiyonları için */
  targetTab?: 'quality' | 'policies';
};

export type AiUsageAssessment = {
  verdict: AiUsageVerdict;
  title: string;
  reasons: string[];
  note: string;
  relatedPolicies: DataPolicy[];
};

export { computeQualityMetrics } from './qualityCompute';

function ruleStatus(value: number, target: number): QualityRuleStatus {
  if (value <= target) return 'Uygun';
  if (value <= target + 3) return 'Uyarı';
  return 'Kritik';
}

function statusTone(status: QualityRuleStatus): QualityRuleRow['tone'] {
  if (status === 'Kritik') return 'danger';
  if (status === 'Uyarı') return 'warning';
  return 'success';
}

export function getQualityRuleRows(dataset: Dataset): QualityRuleRow[] {
  const metrics = computeQualityMetrics(dataset);
  const rows = [
    { key: 'missingData' as const, target: QUALITY_TARGETS.missingData },
    { key: 'duplicates' as const, target: QUALITY_TARGETS.duplicates },
    { key: 'invalidFormat' as const, target: QUALITY_TARGETS.invalidFormat },
    { key: 'nullFields' as const, target: QUALITY_TARGETS.nullFields },
    { key: 'inconsistentData' as const, target: QUALITY_TARGETS.inconsistentData },
  ];

  return rows.map(({ key, target }) => {
    const value = metrics[key];
    const status = ruleStatus(value, target);
    const { label, rule } = QUALITY_METRIC_RULES[key];
    return { label, value, target, status, tone: statusTone(status), rule };
  });
}

function problemLabel(issue: Dataset['fieldIssues'][number]): string {
  if (issue.detail?.trim()) return issue.detail.trim().replace(/\.$/, '');
  const field = issue.field === 'Genel' ? 'Kayıt' : issue.field;
  const map: Record<string, string> = {
    'Eksik veri': `${field} eksik`,
    'Yinelenen kayıt': `${field} yineleniyor`,
    'Format hatası': `${field} formatı hatalı`,
    'Boş alan': `${field} alanı boş`,
    'Tutarsız kayıt': `${field} tutarsız`,
  };
  return map[issue.issue] ?? `${field}: ${issue.issue}`;
}

export function getCriticalProblems(dataset: Dataset): CriticalProblem[] {
  return dataset.fieldIssues
    .filter((issue) => ISSUE_TO_METRIC[issue.issue])
    .map((issue) => {
      const { records, percent } = resolveIssueStats(dataset, issue);
      return {
        field: issue.field,
        label: problemLabel(issue),
        records,
        percent,
        metric: issue.issue,
        metricLabel: METRIC_TAG_LABELS[issue.issue] ?? issue.issue,
        key: `${issue.field}::${issue.issue}`,
      };
    })
    .filter((problem) => problem.records > 0)
    .sort((a, b) => b.percent - a.percent || b.records - a.records)
    .slice(0, 5);
}

function actionFromProblem(problem: CriticalProblem): string {
  const field = problem.field;
  switch (problem.metric) {
    case 'Eksik veri':
      return `${field} alanlarını tamamla`;
    case 'Yinelenen kayıt':
      return `${field} yinelenen kayıtlarını temizle`;
    case 'Format hatası':
      return `${field} doğrulama kuralı uygula`;
    case 'Boş alan':
      return `${field} boş alanlarını doldur`;
    case 'Tutarsız kayıt':
      return `${field} tutarlılık standardını uygula`;
    default:
      return `${problem.label} sorununu gider`;
  }
}

/** Kalite problemleri + AI yönetişim risklerinden türetilen aksiyonlar */
export function getRecommendedActions(dataset: Dataset): RecommendedAction[] {
  const problems = getCriticalProblems(dataset);
  const seenMetrics = new Set<string>();
  const diverse: typeof problems = [];
  for (const problem of problems) {
    if (seenMetrics.has(problem.metric)) continue;
    seenMetrics.add(problem.metric);
    diverse.push(problem);
    if (diverse.length >= 3) break;
  }

  const actions: RecommendedAction[] = diverse.map((problem, index) => ({
    id: `qa-${index}-${problem.key}`,
    text: actionFromProblem(problem),
    problemKey: problem.key,
    targetTab: 'quality',
  }));

  const assessment = getAiUsageAssessment(dataset);
  if (assessment.verdict !== 'suitable') {
    actions.push({
      id: `ai-${dataset.id}`,
      text: 'Anonimleştirme + veri sahibi AI kullanım onayı',
      targetTab: 'policies',
    });
  }

  if (actions.length === 0) {
    return dataset.aiCommentary.recommendations.slice(0, 5).map((text, index) => ({
      id: `rec-${index}`,
      text,
      targetTab: 'quality' as const,
    }));
  }

  return actions.slice(0, 5);
}

export function getAuthorizedRoles(dataset: Dataset): string[] {
  if (dataset.authorizedRoles?.length) return dataset.authorizedRoles;
  switch (dataset.sensitivity) {
    case 'Kısıtlı':
      return ['Veri Sahibi', 'Data Steward', 'Uyumluluk', 'Sistem Yöneticisi'];
    case 'Gizli':
      return ['Veri Sahibi', 'Data Steward', 'Teknik Sorumlu', 'Hukuk'];
    case 'Dahili':
      return ['Veri Sahibi', 'Data Steward', 'Analist'];
    default:
      return ['Tüm kullanıcılar', 'Veri Sahibi'];
  }
}

export function getColumnSensitivity(col: SchemaColumn, dataset: Dataset): Sensitivity {
  if (col.sensitivity) return col.sensitivity;
  const name = col.name.toLocaleLowerCase('tr');
  if (/telefon|e-posta|eposta|tc|kimlik|ad soyad|vergi|taraf/.test(name)) {
    return dataset.sensitivity === 'Herkese Açık' ? 'Dahili' : dataset.sensitivity;
  }
  if (dataset.sensitivity === 'Gizli' || dataset.sensitivity === 'Kısıtlı') {
    return 'Dahili';
  }
  return 'Dahili';
}

export function getAiUsageAssessment(dataset: Dataset): AiUsageAssessment {
  const c = dataset.aiCommentary;
  const verdict: AiUsageVerdict =
    c.verdict ??
    (c.suitable || dataset.aiSuitability
      ? 'suitable'
      : dataset.sensitivity === 'Gizli' || dataset.sensitivity === 'Kısıtlı' || dataset.status === 'Taslak'
        ? 'conditional'
        : 'unsuitable');

  const title =
    verdict === 'suitable'
      ? 'AI eğitiminde kullanılabilir'
      : verdict === 'conditional'
        ? 'Koşullu olarak uygun — kontroller sonrası açılabilir'
        : 'Şu an AI için uygun değil — yeniden değerlendirme gerekir';

  const reasons = (c.risks.length > 0
    ? c.risks
    : [
        `Gizlilik sınıfı: ${dataset.sensitivity}`,
        dataset.status === 'Taslak' ? 'Eksik metadata bulunuyor' : 'Kalite eşikleri aşıldı',
        'AI kullanımına ilişkin Veri Sahibi onayı ve erişim kontrolü tamamlanmalı',
      ]
  ).map((reason) =>
    reason === 'Veri sahibi onayı bulunmuyor'
      ? 'AI kullanımına ilişkin Veri Sahibi onayı bulunmuyor'
      : reason,
  );

  const note =
    c.note ??
    (verdict === 'suitable'
      ? 'Mevcut kalite ve gizlilik koşulları AI kullanımı için uygundur.'
      : 'Hassas alan maskeleme, rol bazlı erişim ve KVKK kontrolleri tamamlandıktan sonra AI kullanımı yeniden değerlendirilebilir.');

  const relatedPolicies = getPoliciesForDataset(dataset).filter(
    (policy) =>
      policy.category === 'Uyumluluk' ||
      policy.category === 'Yapay Zekâ' ||
      policy.category === 'Güvenlik',
  );

  return {
    verdict,
    title,
    reasons: reasons.slice(0, 5),
    note,
    relatedPolicies: relatedPolicies.slice(0, 3),
  };
}

export function getPolicyApplyReason(policy: DataPolicy, dataset: Dataset): string {
  if (policy.name.includes('Kişisel Veri')) {
    return 'Gizli/Kısıtlı sınıflandırma ve PII alanları bu politikayı zorunlu kılar. Ham PII, AI eğitiminde kullanılamaz.';
  }
  if (policy.category === 'Uyumluluk' || policy.category === 'Güvenlik') {
    return `Veri seti “${dataset.sensitivity}” olarak sınıflandırılmıştır.`;
  }
  if (policy.category === 'Kalite') {
    return `Kalite skoru %${dataset.qualityScore}; kalite standartları uygulanır.`;
  }
  if (policy.category === 'Yapay Zekâ') {
    return dataset.aiSuitability
      ? 'AI kullanım değerlendirmesi bu politikayı gerektirir.'
      : 'AI kullanımı koşullu/kısıtlı olduğu için politika uygulanır.';
  }
  if (policy.category === 'Katalog') {
    return 'Katalog metadata zorunlulukları geçerlidir.';
  }
  return `Kapsam: ${policy.scope}`;
}

const glossaryOverrides: Record<
  string,
  Partial<Omit<GlossaryEntry, 'relatedPolicies'>>
> = {
  'ds-001': {
    term: 'Müşteri',
    businessDefinition: 'Kurumun ürün veya hizmet sattığı kişi ya da kuruluşu temsil eden iş varlığıdır.',
    usagePurpose: 'Satış, pazarlama ve müşteri hizmetleri süreçlerinde müşteriyi tekil olarak tanımak ve ilişki yönetmek.',
    relatedProcesses: ['Satış hunisi', 'Kampanya hedefleme', 'Churn analizi', 'Destek ticket açılışı'],
    relatedConcepts: ['CRM Hesabı', 'Cari', 'Potansiyel Müşteri', 'Segment'],
    domain: 'Satış & CRM',
  },
  'ds-002': {
    term: 'Stok',
    businessDefinition: 'Depolardaki malzeme miktarını ve lot bilgisini izleyen operasyonel iş varlığıdır.',
    usagePurpose: 'Tedarik, üretim ve lojistik kararlarında güncel stok doğruluğunu sağlamak.',
    relatedProcesses: ['Envanter sayımı', 'Sipariş rezervasyonu', 'Kritik stok uyarısı', 'Depo transferi'],
    relatedConcepts: ['Envanter', 'Lot', 'Malzeme', 'Depo Lokasyonu'],
    domain: 'Operasyon',
  },
  'ds-003': {
    term: 'Satış',
    businessDefinition: 'Gerçekleşen satış işlemlerini tutar ve kanal kırılımıyla tutan gelir kaydıdır.',
    usagePurpose: 'Performans, tahmin ve bölge analizi için birincil gelir kaynağı olarak kullanmak.',
    relatedProcesses: ['Gelir tanıma', 'Bölge performansı', 'Talep tahmini', 'Çapraz satış'],
    relatedConcepts: ['Gelir', 'Sipariş Satırı', 'Kanal', 'İşlem'],
    domain: 'Satış & CRM',
  },
  'ds-004': {
    term: 'Personel',
    businessDefinition: 'Çalışanın kimlik, pozisyon ve organizasyon bilgisini tutan İK ana verisidir.',
    usagePurpose: 'Bordro, yetkilendirme ve organizasyon yönetimi süreçlerini desteklemek.',
    relatedProcesses: ['İşe alım', 'Organizasyon şeması', 'Yetkilendirme', 'Bordro hazırlığı'],
    relatedConcepts: ['Sicil', 'Pozisyon', 'Organizasyon Birimi', 'Çalışan'],
    domain: 'İnsan Kaynakları',
  },
  'ds-005': {
    term: 'Sipariş',
    businessDefinition: 'Müşteri siparişinin durum, tarih ve tutar bilgisini yöneten operasyonel kayıttır.',
    usagePurpose: 'Teslimat, faturalama ve stok rezervasyonu süreçlerini izlemek.',
    relatedProcesses: ['Sipariş karşılama', 'Teslimat planlama', 'Faturalama', 'İade yönetimi'],
    relatedConcepts: ['Satış Siparişi', 'Teslimat', 'Sipariş Durumu'],
    domain: 'Operasyon',
  },
  'ds-006': {
    term: 'Ürün',
    businessDefinition: 'Satışa sunulan ürünün SKU, kategori ve fiyat bilgisini tutan ürün ana verisidir.',
    usagePurpose: 'Katalog, fiyatlandırma ve stok eşlemesi süreçlerinde ürünü standart tanımlamak.',
    relatedProcesses: ['Ürün katalog yönetimi', 'Fiyatlandırma', 'E-ticaret yayınlama'],
    relatedConcepts: ['SKU', 'Kategori', 'Liste Fiyatı', 'Malzeme Kartı'],
    domain: 'Operasyon',
  },
  'ds-007': {
    term: 'Finans Kaydı',
    businessDefinition: 'Muhasebe belge ve hesap hareketlerini içeren finansal iş kaydıdır.',
    usagePurpose: 'Dönem kapanışı, finansal raporlama ve denetim süreçlerini desteklemek.',
    relatedProcesses: ['Dönem kapanışı', 'Bilanço hazırlığı', 'Gider dağılımı', 'Denetim'],
    relatedConcepts: ['Hesap Planı', 'Yevmiye', 'Borç/Alacak', 'Mali Dönem'],
    domain: 'Finans',
  },
  'ds-008': {
    term: 'Pazarlama Kampanyası',
    businessDefinition: 'Kampanya performansını (açılma, tıklama, dönüşüm) izleyen pazarlama varlığıdır.',
    usagePurpose: 'Kanal etkinliğini ölçmek ve müşteri etkileşimini optimize etmek.',
    relatedProcesses: ['Kampanya planlama', 'ROI analizi', 'Kanal optimizasyonu', 'Atıf modeli'],
    relatedConcepts: ['CTR', 'Dönüşüm', 'Bütçe', 'Kanal'],
    domain: 'Pazarlama',
  },
  'ds-009': {
    term: 'Tedarikçi',
    businessDefinition: 'Kuruma mal veya hizmet sağlayan firmayı tanımlayan ana veridir.',
    usagePurpose: 'Satın alma, sözleşme ve tedarikçi performans süreçlerini yürütmek.',
    relatedProcesses: ['Satın alma talebi', 'Tedarikçi değerlendirme', 'Sözleşme yenileme'],
    relatedConcepts: ['Vendor', 'Performans Skoru', 'Ödeme Vadesi'],
    domain: 'Satın Alma',
  },
  'ds-010': {
    term: 'IoT Sensörü',
    businessDefinition: 'Ekipmanlardan gelen sıcaklık, titreşim ve enerji ölçümlerini toplayan sensör verisidir.',
    usagePurpose: 'Öngörücü bakım ve operasyonel izleme kararlarını desteklemek.',
    relatedProcesses: ['Öngörücü bakım', 'Enerji izleme', 'Ekipman sağlık kontrolü'],
    relatedConcepts: ['Telemetri', 'Ölçüm', 'Ekipman Durumu'],
    domain: 'Operasyon',
  },
  'ds-011': {
    term: 'Sözleşme',
    businessDefinition: 'Kurum ile taraflar arasındaki anlaşmanın tarih, tutar ve hukuki durumunu yöneten iş varlığıdır.',
    usagePurpose: 'Yenileme, uyumluluk ve hukuki takip süreçlerinde sözleşmeyi izlemek.',
    relatedProcesses: ['Sözleşme yenileme', 'Hukuki inceleme', 'Taraf yönetimi', 'Risk değerlendirme'],
    relatedConcepts: ['Kontrat', 'Yenileme', 'Taraf', 'Yürürlük'],
    domain: 'Hukuk & Uyumluluk',
  },
  'ds-012': {
    term: 'Eski Sipariş',
    businessDefinition: '2019 yılına ait arşivlenmiş sipariş kayıtlarını temsil eden tarihsel iş varlığıdır.',
    usagePurpose: 'Tarihsel analiz ve referans için salt okunur arşiv olarak kullanmak.',
    relatedProcesses: ['Tarihsel raporlama', 'Arşiv erişimi'],
    relatedConcepts: ['Arşiv Sipariş', 'Tarihsel Kayıt'],
    domain: 'Operasyon',
  },
};

function defaultProcesses(dataset: Dataset): string[] {
  if (dataset.usedInReports.length > 0) {
    return dataset.usedInReports.slice(0, 3).map((r) => `${r} süreci`);
  }
  return ['Operasyonel raporlama', 'Karar destek', 'Yönetişim kontrolü'];
}

export function getGlossaryForDataset(dataset: Dataset): GlossaryEntry {
  const override = glossaryOverrides[dataset.id];
  const relatedPolicies = getPoliciesForDataset(dataset)
    .slice(0, 4)
    .map((p) => p.name);

  return {
    term: override?.term ?? dataset.name,
    businessDefinition:
      override?.businessDefinition ??
      `${dataset.name}, iş süreçlerinde karar ve raporlama için kullanılan kurumsal veri varlığıdır.`,
    usagePurpose:
      override?.usagePurpose ??
      (dataset.description.split('.')[0]
        ? `${dataset.description.split('.')[0].trim()}.`
        : 'İş kararları ve raporlama süreçlerini desteklemek.'),
    relatedProcesses: override?.relatedProcesses ?? defaultProcesses(dataset),
    relatedConcepts:
      override?.relatedConcepts ??
      [`${dataset.name} Kaydı`, `${dataset.name} Ana Verisi`, 'İş Varlığı'],
    relatedPolicies,
    domain:
      override?.domain ??
      (dataset.sourceSystem.includes('CRM')
        ? 'Satış & CRM'
        : dataset.sourceSystem.includes('ERP') || dataset.sourceSystem.includes('SAP')
          ? 'Operasyon'
          : 'Veri Yönetişimi'),
  };
}

function isSourceLikeSystem(name: string): boolean {
  return /sharepoint|salesforce|sap|oracle|sql|hcm|crm|erp|fi\b|mm\b|data lake/i.test(name);
}

function consumerRoleLabel(label: string, dataset: Dataset): string {
  const lower = label.toLocaleLowerCase('tr');
  if (/governiq/.test(lower)) return 'Veri Kataloğu';
  if (/power bi/.test(lower)) return 'Dashboard / Yönetim Raporları';
  if (/active directory|ad\b/.test(lower)) return 'Kimlik Doğrulama';
  if (/ik portal|i̇k portal|hr portal/.test(lower)) return 'Personel Uygulaması';
  if (/müşteri portal/.test(lower)) return 'Müşteri Uygulaması';
  if (/satınalma|satin alma|satın alma/.test(lower)) return 'Satın Alma Uygulaması';
  if (/dynamics|crm/.test(lower)) return 'CRM Uygulaması';
  if (/pazarlama/.test(lower)) return 'Pazarlama Platformu';
  if (/ai analiz|yapay zek/.test(lower)) return 'AI Analiz';
  if (dataset.usedInReports.includes(label)) return 'Yönetim Raporu';
  return 'İş Uygulaması';
}

function buildPipelineNodes(dataset: Dataset): LineageNode[] {
  const records = `${formatNumber(dataset.recordCount)} kayıt`;

  return [
    {
      id: `${dataset.id}-src`,
      label: dataset.sourceSystem,
      type: 'source',
      description: `Kaynak: ${dataset.sourceSystem}`,
      system: dataset.sourceSystem,
      meta: { primary: records },
    },
    {
      id: `${dataset.id}-etl`,
      label: 'Azure Data Factory',
      type: 'process',
      description: 'ETL süreci',
      system: 'ADF',
      meta: { primary: 'Günlük batch' },
    },
    {
      id: `${dataset.id}-db`,
      label: 'SQL Server',
      type: 'storage',
      description: 'Operasyonel depolama',
      system: 'SQL Server',
      meta: { primary: records },
    },
    {
      id: `${dataset.id}-wh`,
      label: 'Veri Ambarı',
      type: 'warehouse',
      description: 'Analitik katman',
      system: 'Synapse',
      meta: { primary: 'Analitik model' },
    },
  ];
}

function buildConsumerNodes(dataset: Dataset): LineageNode[] {
  const systemConsumers = dataset.usedInSystems.filter((s) => !isSourceLikeSystem(s));
  const labels = ['GovernIQ', 'Power BI', ...systemConsumers].filter(
    (v, i, arr) => arr.indexOf(v) === i,
  );

  return labels.slice(0, 4).map((label, i) => {
    const isPowerBI = /power bi/i.test(label);
    return {
      id: `${dataset.id}-out-${i}`,
      label,
      type: (isPowerBI ? 'bi' : 'output') as LineageNode['type'],
      description: label,
      system: label,
      meta: { primary: consumerRoleLabel(label, dataset) },
    };
  });
}

function buildLineageEdges(pipeline: LineageNode[], consumers: LineageNode[]): LineageEdge[] {
  const edges: LineageEdge[] = [];
  for (let i = 0; i < pipeline.length - 1; i++) {
    edges.push({ from: pipeline[i].id, to: pipeline[i + 1].id });
  }
  const hub = pipeline[pipeline.length - 1];
  for (const consumer of consumers) {
    edges.push({ from: hub.id, to: consumer.id });
  }
  return edges;
}

function buildLineageSummary(dataset: Dataset, consumers: LineageNode[]): string {
  const names = consumers.map((c) => c.label);
  const last = names.length > 1 ? names.slice(0, -1).join(', ') + ' ve ' + names[names.length - 1] : names[0] ?? 'hedef sistemler';
  return `Bu veri seti ${dataset.sourceSystem}'den alınır, Azure Data Factory ile SQL Server ve Veri Ambarı'na aktarılır. Buradan ${last} tarafından kullanılır.`;
}

export function getLineageForDataset(dataset: Dataset): LineageFlow {
  const pipeline = buildPipelineNodes(dataset);
  const consumerNodes = buildConsumerNodes(dataset);

  return {
    datasetId: dataset.id,
    summary: buildLineageSummary(dataset, consumerNodes),
    isDemo: true,
    nodes: [...pipeline, ...consumerNodes],
    edges: buildLineageEdges(pipeline, consumerNodes),
    consumers: consumerNodes.map((n) => n.label),
  };
}

export function getUpstreamLineageNodes(flow: LineageFlow): LineageNode[] {
  return flow.nodes.filter((n) => !['bi', 'output'].includes(n.type));
}

export function getConsumerLineageNodes(flow: LineageFlow): LineageNode[] {
  return flow.nodes.filter((n) => n.type === 'bi' || n.type === 'output');
}

export function getHistoryForDataset(dataset: Dataset): ChangeHistoryEntry[] {
  const accessStamp = dataset.lastAccessDate ?? dataset.lastUpdated;
  const entries: ChangeHistoryEntry[] = [
    {
      id: `${dataset.id}-h0`,
      changedBy: dataset.dataSteward,
      change: 'Veri seti metadata ve kalite durumu güncellendi',
      timestamp: dataset.lastUpdated,
      version: 'v1.3.1',
      previousValue: 'Önceki sürüm',
      newValue: `Kalite %${dataset.qualityScore} · ${formatNumber(dataset.recordCount)} kayıt`,
    },
    {
      id: `${dataset.id}-h1`,
      changedBy: dataset.technicalOwner,
      change: 'Şema kolon açıklamaları güncellendi',
      timestamp: '2026-07-28 11:10',
      version: 'v1.3.0',
      previousValue: 'Eski kolon açıklamaları',
      newValue: 'Güncel iş açıklamaları eklendi',
    },
    {
      id: `${dataset.id}-h2`,
      changedBy: dataset.dataSteward,
      change: 'Kalite skoru yeniden hesaplandı',
      timestamp: '2026-07-15 12:00',
      version: 'v1.2.2',
      previousValue: `%${Math.min(99, dataset.qualityScore + 2)}`,
      newValue: `%${dataset.qualityScore}`,
    },
    {
      id: `${dataset.id}-h3`,
      changedBy: dataset.owner,
      change: 'Hassasiyet seviyesi ve erişim rolleri gözden geçirildi',
      timestamp: '2026-07-12 16:40',
      version: 'v1.2.0',
      previousValue: 'Dahili',
      newValue: dataset.sensitivity,
    },
    {
      id: `${dataset.id}-h4`,
      changedBy: 'GovernIQ Bot',
      change: `Otomatik tarama: ${formatNumber(dataset.recordCount)} kayıt doğrulandı`,
      timestamp: '2026-07-01 09:00',
      version: 'v1.1.0',
      previousValue: 'Tarama bekleniyor',
      newValue: 'Tarama tamamlandı',
      automated: true,
    },
    {
      id: `${dataset.id}-h5`,
      changedBy: 'GovernIQ Bot',
      change: 'Otomatik erişim denetimi kaydı oluşturuldu',
      timestamp: accessStamp,
      version: 'v1.3.2',
      previousValue: '—',
      newValue: `Son erişim: ${accessStamp}`,
      automated: true,
    },
  ];

  return entries
    .concat(getDatasetHistoryExtras(dataset.id))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function getPoliciesForDataset(dataset: Dataset): DataPolicy[] {
  const name = dataset.name.toLocaleLowerCase('tr');
  return dataPolicies.filter((policy) => {
    if (policy.scope.toLocaleLowerCase('tr').includes('tüm')) return true;
    const scopeParts = policy.scope.split(',').map((s) => s.trim().toLocaleLowerCase('tr'));
    if (scopeParts.some((part) => name.includes(part) || part.includes(name))) return true;
    if (dataset.sensitivity === 'Kısıtlı' || dataset.sensitivity === 'Gizli') {
      return policy.category === 'Uyumluluk' || policy.category === 'Güvenlik';
    }
    if (!dataset.aiSuitability && policy.category === 'Yapay Zekâ') return true;
    return policy.category === 'Kalite' || policy.category === 'Katalog';
  });
}

export function getDatasetQualityTrend(dataset: Dataset) {
  const { qualityTrend } = buildCatalogModel(getDatasets());
  const offset = (dataset.qualityScore - 80) / 6;
  return qualityTrend.map((point, index) => ({
    month: point.month,
    score: Math.max(
      55,
      Math.min(99, Math.round(dataset.qualityScore + offset * (index - 4) * 0.35 - (5 - index))),
    ),
  }));
}

export function getInsightsForDataset(datasetId: string) {
  return buildCatalogModel(getDatasets()).consistentAiInsights.filter(
    (i) => i.datasetId === datasetId,
  );
}

export { dataPolicies };
