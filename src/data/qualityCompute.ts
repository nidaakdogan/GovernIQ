import type { Dataset, QualityMetrics } from '../types';

export const ISSUE_TO_METRIC: Record<string, keyof QualityMetrics> = {
  'Eksik veri': 'missingData',
  'Yinelenen kayıt': 'duplicates',
  'Format hatası': 'invalidFormat',
  'Boş alan': 'nullFields',
  'Tutarsız kayıt': 'inconsistentData',
};

function roundPercent(value: number): number {
  return Math.round(value * 10) / 10;
}

function parsePercent(value: string): number | null {
  const n = Number.parseFloat(value.replace('%', '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** fieldIssues → kayıt sayısı + yüzde (tek hesaplama kuralı) */
export function resolveIssueStats(
  dataset: Dataset,
  issue: Dataset['fieldIssues'][number],
): { records: number; percent: number } {
  const total = Math.max(1, dataset.recordCount);

  // Yüzde varsa kayıt adedi ondan türetilir — hard-code adet ile sapma olmaz
  if (issue.value.includes('%')) {
    const percent = parsePercent(issue.value) ?? 0;
    return {
      records: Math.round((total * percent) / 100),
      percent,
    };
  }

  if (issue.affectedRecords != null && issue.affectedRecords >= 0) {
    return {
      records: issue.affectedRecords,
      percent: roundPercent((issue.affectedRecords / total) * 100),
    };
  }

  const records = Number.parseInt(issue.value.replace(/\D/g, ''), 10);
  if (!Number.isFinite(records) || records <= 0) {
    return { records: 0, percent: 0 };
  }

  return {
    records,
    percent: roundPercent((records / total) * 100),
  };
}

/**
 * Kalite metrikleri tek kaynaktan: fieldIssues.
 * Dashboard / Katalog / Detay aynı fonksiyonu kullanır.
 */
export function computeQualityMetrics(dataset: Dataset): QualityMetrics {
  const metrics: QualityMetrics = {
    missingData: 0,
    duplicates: 0,
    invalidFormat: 0,
    nullFields: 0,
    inconsistentData: 0,
  };

  for (const issue of dataset.fieldIssues) {
    const key = ISSUE_TO_METRIC[issue.issue];
    if (!key) continue;
    const { percent } = resolveIssueStats(dataset, issue);
    metrics[key] = Math.max(metrics[key], percent);
  }

  return metrics;
}

/**
 * Kalite skoru; eksik / yinelenen / format / boş alan / tutarsızlık oranlarından hesaplanır.
 * Ağırlıklar yönetişim önceliğine göre (tamlık ve benzersizlik daha yüksek etki).
 */
export function computeQualityScore(metrics: QualityMetrics): number {
  const penalty =
    metrics.missingData * 1.0 +
    metrics.duplicates * 0.9 +
    metrics.invalidFormat * 0.7 +
    metrics.nullFields * 0.4 +
    metrics.inconsistentData * 0.5;
  return Math.round(Math.max(0, Math.min(100, 100 - penalty)));
}

export const QUALITY_SCORE_HOVER =
  'Kalite skoru; tamlık, doğruluk, benzersizlik, tutarlılık ve güncellik kontrollerinden hesaplanmıştır.';

/** Her zaman güncel metrikleri döner (stored değer yerine) */
export function getQualityMetrics(dataset: Dataset): QualityMetrics {
  return computeQualityMetrics(dataset);
}

/** Sistem genelinde en son güncelleme (Dashboard "Son güncelleme") */
export function getLatestDatasetUpdate(items: Dataset[]): string | undefined {
  if (items.length === 0) return undefined;
  return [...items].sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated))[0]
    ?.lastUpdated;
}
