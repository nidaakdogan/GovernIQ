import type { RiskLevel, Sensitivity, DatasetStatus, InsightSeverity, Priority } from '../types';

export function scoreColor(score: number): string {
  if (score >= 90) return '#0f7b3a';
  if (score >= 80) return '#0078d4';
  if (score >= 70) return '#d08300';
  return '#c42b32';
}

/**
 * Kalite skoru → risk seviyesi (düşük kalite = yüksek risk).
 * Eşikler scoreColor / scoreBadgeClass ile aynıdır:
 * 0–69 Kritik · 70–79 Yüksek · 80–89 Orta · 90–100 Düşük
 */
export function riskLevelFromQualityScore(score: number): RiskLevel {
  if (score < 70) return 'Kritik';
  if (score < 80) return 'Yüksek';
  if (score < 90) return 'Orta';
  return 'Düşük';
}

/** Kurumsal DQ risk eşik açıklamaları — tüm ekranlarda ortak */
export const RISK_LEVEL_THRESHOLDS: Array<{
  level: RiskLevel;
  range: string;
  description: string;
}> = [
  {
    level: 'Kritik',
    range: '0–69',
    description: 'Acil müdahale gerektiren düşük kalite skoru.',
  },
  {
    level: 'Yüksek',
    range: '70–79',
    description: 'Öncelikli izleme ve düzeltme planı gerekir.',
  },
  {
    level: 'Orta',
    range: '80–89',
    description: 'Kabul edilebilir; iyileştirme fırsatları vardır.',
  },
  {
    level: 'Düşük',
    range: '90–100',
    description: 'Hedef bandında; rutin izleme yeterlidir.',
  },
];

export type QualityProblemStatus = 'Açık' | 'İnceleniyor' | 'Çözüldü' | 'Beklemede';
export type QualityProblemType =
  | 'Eksik Veri'
  | 'Yinelenen Kayıt'
  | 'Format'
  | 'Boş Alan'
  | 'Tutarlılık';

export function qualityProblemStatusClass(status: QualityProblemStatus): string {
  switch (status) {
    case 'Açık':
      return 'is-open';
    case 'İnceleniyor':
      return 'is-review';
    case 'Beklemede':
      return 'is-pending';
    case 'Çözüldü':
      return 'is-resolved';
  }
}

export function scoreBadgeClass(score: number): string {
  if (score >= 90) return 'badge-success';
  if (score >= 80) return 'badge-info';
  if (score >= 70) return 'badge-warning';
  return 'badge-danger';
}

export function riskBadgeClass(risk: RiskLevel): string {
  switch (risk) {
    case 'Düşük':
      return 'badge-success';
    case 'Orta':
      return 'badge-warning';
    case 'Yüksek':
    case 'Kritik':
      return 'badge-danger';
  }
}

export function sensitivityBadgeClass(s: Sensitivity): string {
  switch (s) {
    case 'Herkese Açık':
      return 'badge-success';
    case 'Dahili':
      return 'badge-info';
    case 'Gizli':
      return 'badge-warning';
    case 'Kısıtlı':
      return 'badge-restricted';
  }
}

export function statusBadgeClass(status: DatasetStatus): string {
  switch (status) {
    case 'Aktif':
      return 'badge-success';
    case 'Taslak':
    case 'Pasif':
      return 'badge-neutral';
    case 'Onay Bekliyor':
    case 'Revizyonda':
    case 'İnceleniyor':
      return 'badge-warning';
    case 'Arşiv':
    case 'Kullanımdan Kaldırıldı':
      return 'badge-danger';
  }
}

/** Arşiv / kullanımdan kaldırılmış — aktif katalog ve dönem analizlerinde hariç tutulur */
export function isRetiredStatus(status: DatasetStatus): boolean {
  return status === 'Arşiv' || status === 'Kullanımdan Kaldırıldı';
}

export function severityAccent(severity: InsightSeverity): string {
  switch (severity) {
    case 'info':
      return '#0078d4';
    case 'warning':
      return '#d08300';
    case 'critical':
      return '#c42b32';
    case 'success':
      return '#0f7b3a';
  }
}

export function severityBadgeClass(severity: InsightSeverity): string {
  switch (severity) {
    case 'info':
      return 'badge-info';
    case 'warning':
      return 'badge-warning';
    case 'critical':
      return 'badge-danger';
    case 'success':
      return 'badge-success';
  }
}

export function severityLabel(severity: InsightSeverity): string {
  switch (severity) {
    case 'info':
      return 'Bilgi';
    case 'warning':
      return 'Uyarı';
    case 'critical':
      return 'Kritik';
    case 'success':
      return 'Olumlu';
  }
}

export function priorityBadgeClass(priority: Priority): string {
  switch (priority) {
    case 'Düşük':
      return 'badge-neutral';
    case 'Orta':
      return 'badge-info';
    case 'Yüksek':
      return 'badge-warning';
    case 'Kritik':
      return 'badge-danger';
  }
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('tr-TR').format(n);
}

const trMonths = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

/** "2026-08-03 14:22" → { date: "3 Ağustos 2026", time: "14:22" } */
export function formatDateTimeParts(value: string): { date: string; time: string } {
  const [datePart, timePart = ''] = value.trim().split(/\s+/);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return { date: value, time: '' };
  return {
    date: `${d} ${trMonths[m - 1]} ${y}`,
    time: timePart.slice(0, 5),
  };
}

/** "2026-07-15 12:00" → "15 Temmuz 2026, 12:00" */
export function formatDateTimeDisplay(value: string): string {
  const { date, time } = formatDateTimeParts(value);
  if (!time) return date;
  return `${date}, ${time}`;
}

/** Short labels for crowded chart axes — full name stays in tooltip via payload */
export function shortChartLabel(name: string, max = 11): string {
  const aliases: Record<string, string> = {
    'Pazarlama Kampanyaları': 'Pazarlama Kamp.',
    'Eski Siparişler 2019': 'Eski Siparişler',
    'IoT Sensörleri': 'IoT Sensörleri',
  };
  if (aliases[name]) return aliases[name];
  if (name.length <= max) return name;
  return `${name.slice(0, max - 1)}…`;
}

/** Darken a hex color for hover emphasis (enterprise chart feedback) */
export function darkenHex(hex: string, amount = 0.18): string {
  const raw = hex.replace('#', '');
  if (raw.length !== 6) return hex;
  const num = Number.parseInt(raw, 16);
  const r = Math.max(0, Math.round(((num >> 16) & 255) * (1 - amount)));
  const g = Math.max(0, Math.round(((num >> 8) & 255) * (1 - amount)));
  const b = Math.max(0, Math.round((num & 255) * (1 - amount)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
