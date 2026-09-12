import type {
  ChangeHistoryEntry,
  Dataset,
  QualityMetrics,
  RiskLevel,
  Sensitivity,
  DatasetStatus,
} from '../types';
import { datasets as seedDatasets } from './mockData';
import {
  computeQualityMetrics,
  computeQualityScore,
} from './qualityCompute';
import { riskLevelFromQualityScore } from '../utils/helpers';

export type DatasetUpdateMeta = {
  changedBy?: string;
  change?: string;
  automated?: boolean;
};

export type DatasetPatch = Partial<
  Pick<
    Dataset,
    | 'owner'
    | 'ownerEmail'
    | 'ownerOrg'
    | 'sensitivity'
    | 'status'
    | 'description'
    | 'recordCount'
    | 'aiSuitability'
    | 'lastAccessDate'
    | 'technicalOwner'
    | 'dataSteward'
  >
> & {
  /** Alan bazlı oran güncellemesi — metrikler ve skor yeniden hesaplanır */
  fieldIssuePercents?: Array<{ field: string; issue: string; percent: number }>;
  /** Doğrudan metrik yaması (fieldIssues ile senkronize edilir) */
  qualityMetrics?: Partial<QualityMetrics>;
};

type Listener = () => void;

function deepCloneDatasets(source: Dataset[]): Dataset[] {
  return structuredClone(source);
}

function nowStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

function recomputeQuality(dataset: Dataset) {
  dataset.qualityMetrics = computeQualityMetrics(dataset);
  dataset.qualityScore = computeQualityScore(dataset.qualityMetrics);
  dataset.riskLevel = riskLevelFromQualityScore(dataset.qualityScore);
}

function applyMetricToIssues(dataset: Dataset, metrics: Partial<QualityMetrics>) {
  const metricToIssue: Record<keyof QualityMetrics, string> = {
    missingData: 'Eksik veri',
    duplicates: 'Yinelenen kayıt',
    invalidFormat: 'Format hatası',
    nullFields: 'Boş alan',
    inconsistentData: 'Tutarsız kayıt',
  };

  (Object.keys(metrics) as Array<keyof QualityMetrics>).forEach((key) => {
    const percent = metrics[key];
    if (percent == null) return;
    const issueType = metricToIssue[key];
    const matches = dataset.fieldIssues.filter((i) => i.issue === issueType);
    if (matches.length === 0) {
      dataset.fieldIssues.push({
        field: 'Genel',
        issue: issueType,
        value: `%${percent}`,
        detail: `${issueType} oranı güncellendi`,
        affectedRecords: Math.round((dataset.recordCount * percent) / 100),
      });
      return;
    }
    // Aynı metrik tipindeki tüm alanları hedef orana hizala (max tutarlı kalsın)
    matches.forEach((issue, index) => {
      const share = index === 0 ? percent : Math.min(percent, percent * 0.25);
      issue.value = `%${share}`;
      issue.affectedRecords = Math.round((dataset.recordCount * share) / 100);
    });
  });
}

let datasetsState: Dataset[] = deepCloneDatasets(seedDatasets);
let version = 0;
const listeners = new Set<Listener>();
const historyExtra: Record<string, ChangeHistoryEntry[]> = {};

/**
 * Global Last Sync Time — tek kaynak.
 * Modül yüklenince (tarayıcı yenileme) bir kez set edilir.
 * SPA sayfa geçişlerinde değişmez; yalnızca syncDataNow() ile güncellenir.
 */
let lastDataSyncAt: string = nowStamp();

// İlk yüklemede kaliteyi tek kaynaktan hesapla
datasetsState.forEach(recomputeQuality);

function emit() {
  version += 1;
  listeners.forEach((listener) => listener());
}

export function subscribeDataStore(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDataStoreVersion(): number {
  return version;
}

/** Uygulama geneli son veri senkronizasyonu damgası ("2026-08-07 09:42") */
export function getLastDataSyncAt(): string {
  return lastDataSyncAt;
}

/**
 * Refresh / Sync / Veri Yenile tamamlandığında çağrılır.
 * Kaynak veriyi yeniden yükler, türetilmiş alanları hesaplar,
 * global senkron zamanını günceller — tüm modüller aynı damgayı görür.
 */
export function syncDataNow(): string {
  datasetsState = deepCloneDatasets(seedDatasets);
  datasetsState.forEach(recomputeQuality);
  lastDataSyncAt = nowStamp();
  emit();
  return lastDataSyncAt;
}

/** Tek doğruluk kaynağı — tüm modüller buradan okur */
export function getDatasets(): Dataset[] {
  return datasetsState;
}

export function getDatasetById(id: string): Dataset | undefined {
  return datasetsState.find((d) => d.id === id);
}

export function getDatasetHistoryExtras(datasetId: string): ChangeHistoryEntry[] {
  return historyExtra[datasetId] ?? [];
}

function pushHistory(
  datasetId: string,
  entry: Omit<ChangeHistoryEntry, 'id' | 'version'> & { version?: string },
) {
  const list = historyExtra[datasetId] ?? (historyExtra[datasetId] = []);
  const versionLabel = entry.version ?? `v1.${3 + list.length}.${list.length}`;
  list.unshift({
    id: `${datasetId}-live-${Date.now()}-${list.length}`,
    version: versionLabel,
    changedBy: entry.changedBy,
    change: entry.change,
    timestamp: entry.timestamp,
    previousValue: entry.previousValue,
    newValue: entry.newValue,
    automated: entry.automated,
  });
}

function summarizePatch(
  before: Dataset,
  after: Dataset,
  patch: DatasetPatch,
): { change: string; previousValue: string; newValue: string } {
  if (patch.owner && patch.owner !== before.owner) {
    return {
      change: 'Veri sahibi güncellendi',
      previousValue: before.owner,
      newValue: after.owner,
    };
  }
  if (patch.sensitivity && patch.sensitivity !== before.sensitivity) {
    return {
      change: 'Hassasiyet seviyesi güncellendi',
      previousValue: before.sensitivity,
      newValue: after.sensitivity,
    };
  }
  if (patch.status && patch.status !== before.status) {
    return {
      change: 'Durum güncellendi',
      previousValue: before.status,
      newValue: after.status,
    };
  }
  if (
    patch.qualityMetrics ||
    patch.fieldIssuePercents ||
    before.qualityScore !== after.qualityScore
  ) {
    return {
      change: 'Kalite skoru ve metrikler yeniden hesaplandı',
      previousValue: `%${before.qualityScore} · Risk ${before.riskLevel}`,
      newValue: `%${after.qualityScore} · Risk ${after.riskLevel}`,
    };
  }
  if (patch.recordCount != null && patch.recordCount !== before.recordCount) {
    return {
      change: 'Kayıt sayısı güncellendi',
      previousValue: String(before.recordCount),
      newValue: String(after.recordCount),
    };
  }
  if (patch.aiSuitability != null && patch.aiSuitability !== before.aiSuitability) {
    return {
      change: 'AI kullanım uygunluğu güncellendi',
      previousValue: before.aiSuitability ? 'Uygun' : 'Uygun değil',
      newValue: after.aiSuitability ? 'Uygun' : 'Uygun değil',
    };
  }
  return {
    change: 'Veri seti metadata güncellendi',
    previousValue: before.name,
    newValue: after.name,
  };
}

/**
 * Ana kayıt güncellemesi — tek kaynak.
 * Kalite metrikleri / skor / risk türetilir; geçmiş kaydı yazılır; aboneler bilgilendirilir.
 */
export function updateDataset(
  id: string,
  patch: DatasetPatch,
  meta: DatasetUpdateMeta = {},
): Dataset | undefined {
  const index = datasetsState.findIndex((d) => d.id === id);
  if (index < 0) return undefined;

  const before = structuredClone(datasetsState[index]);
  const next = structuredClone(datasetsState[index]);

  const scalarKeys: Array<keyof DatasetPatch> = [
    'owner',
    'ownerEmail',
    'ownerOrg',
    'sensitivity',
    'status',
    'description',
    'recordCount',
    'aiSuitability',
    'lastAccessDate',
    'technicalOwner',
    'dataSteward',
  ];

  for (const key of scalarKeys) {
    const value = patch[key];
    if (value !== undefined) {
          (next as unknown as Record<string, unknown>)[key] = value;
    }
  }

  if (patch.fieldIssuePercents?.length) {
    for (const upd of patch.fieldIssuePercents) {
      const issue = next.fieldIssues.find(
        (i) => i.field === upd.field && i.issue === upd.issue,
      );
      if (issue) {
        issue.value = `%${upd.percent}`;
        issue.affectedRecords = Math.round((next.recordCount * upd.percent) / 100);
      }
    }
  }

  if (patch.qualityMetrics) {
    applyMetricToIssues(next, patch.qualityMetrics);
  }

  recomputeQuality(next);
  next.lastUpdated = nowStamp();

  datasetsState = [
    ...datasetsState.slice(0, index),
    next,
    ...datasetsState.slice(index + 1),
  ];

  const summary = summarizePatch(before, next, patch);
  pushHistory(id, {
    changedBy: meta.changedBy ?? 'Nida Arslan',
    change: meta.change ?? summary.change,
    timestamp: next.lastUpdated,
    previousValue: summary.previousValue,
    newValue: summary.newValue,
    automated: meta.automated ?? false,
  });

  emit();
  return next;
}

/** Demo: hedef skora yaklaşacak şekilde metrikleri düşürür */
export function improveDatasetQuality(id: string, targetScoreHint = 84): Dataset | undefined {
  const current = getDatasetById(id);
  if (!current) return undefined;

  // Müşteri demo senaryosu — deterministik %84 civarı
  if (id === 'ds-001' && targetScoreHint >= 84) {
    return updateDataset(
      id,
      {
        qualityMetrics: {
          missingData: 9,
          duplicates: 2.2,
          invalidFormat: 3,
          nullFields: 5.5,
          inconsistentData: 2.2,
        },
      },
      {
        changedBy: 'Nida Arslan',
        change: 'Kalite iyileştirme aksiyonu uygulandı (telefon / format / boş alan)',
      },
    );
  }

  const metrics = { ...current.qualityMetrics };
  const scale = 0.65;
  metrics.missingData = Math.max(2, Math.round(metrics.missingData * scale * 10) / 10);
  metrics.duplicates = Math.max(0.5, Math.round(metrics.duplicates * scale * 10) / 10);
  metrics.invalidFormat = Math.max(0.5, Math.round(metrics.invalidFormat * scale * 10) / 10);
  metrics.nullFields = Math.max(1, Math.round(metrics.nullFields * scale * 10) / 10);
  metrics.inconsistentData = Math.max(0.5, Math.round(metrics.inconsistentData * scale * 10) / 10);

  return updateDataset(
    id,
    { qualityMetrics: metrics },
    {
      changedBy: 'Nida Arslan',
      change: 'Kalite iyileştirme aksiyonu uygulandı',
    },
  );
}

export type { RiskLevel, Sensitivity, DatasetStatus };
