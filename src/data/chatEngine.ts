import { getDatasets } from './dataStore';
import { buildCatalogModel } from './selectors';
import { getQualityMetrics } from './qualityCompute';
import {
  formatDateTimeDisplay,
  isRetiredStatus,
} from '../utils/helpers';
import type { ChatReply, Dataset } from '../types';

/** Canlı katalog — her soruda tek kaynaktan okunur */
function liveDatasets(): Dataset[] {
  return getDatasets();
}

function liveInsights() {
  return buildCatalogModel(getDatasets()).consistentAiInsights;
}

/** Türkçe güvenli küçük harf */
function norm(text: string): string {
  return text.toLocaleLowerCase('tr-TR').trim();
}

const DATASET_ALIASES: Array<{ id: string; aliases: string[] }> = [
  { id: 'ds-001', aliases: ['müşteri', 'musteri', 'crm', 'customer'] },
  { id: 'ds-002', aliases: ['stok', 'envanter', 'malzeme'] },
  { id: 'ds-003', aliases: ['satış', 'satis', 'sales'] },
  { id: 'ds-004', aliases: ['personel', 'çalışan', 'calisan', 'ik', 'hr'] },
  { id: 'ds-005', aliases: ['sipariş', 'siparis', 'order'] },
  { id: 'ds-006', aliases: ['ürün', 'urun', 'product', 'sku'] },
  { id: 'ds-007', aliases: ['finans', 'muhasebe', 'fi'] },
  { id: 'ds-008', aliases: ['pazarlama', 'kampanya'] },
  { id: 'ds-009', aliases: ['tedarikçi', 'tedarikci', 'supplier'] },
  { id: 'ds-010', aliases: ['iot', 'sensör', 'sensor'] },
  { id: 'ds-011', aliases: ['sözleşme', 'sozlesme', 'contract'] },
  { id: 'ds-012', aliases: ['eski sipariş', 'arşiv', 'arsiv'] },
];

function sourceOf(dataset: Dataset) {
  return {
    datasetName: dataset.name,
    qualityScore: dataset.qualityScore,
    owner: dataset.owner,
  };
}

function findDatasetInQuestion(q: string): Dataset | undefined {
  const ranked = [...liveDatasets()].sort((a, b) => b.name.length - a.name.length);
  for (const dataset of ranked) {
    if (q.includes(norm(dataset.name))) return dataset;
  }
  for (const entry of DATASET_ALIASES) {
    if (entry.aliases.some((alias) => q.includes(alias))) {
      return liveDatasets().find((d) => d.id === entry.id);
    }
  }
  return undefined;
}

function byRiskQuality(): Dataset[] {
  const weight = { Kritik: 4, Yüksek: 3, Orta: 2, Düşük: 1 };
  return [...liveDatasets()]
    .filter((d) => !isRetiredStatus(d.status))
    .sort(
      (a, b) =>
        weight[b.riskLevel] - weight[a.riskLevel] || a.qualityScore - b.qualityScore,
    );
}

function isOwnerIntent(q: string): boolean {
  return (
    q.includes('sahip') ||
    q.includes('sahibi') ||
    q.includes('owner') ||
    (q.includes('kim') && (q.includes('veri') || q.includes('sorumlu') || Boolean(findDatasetInQuestion(q))))
  );
}

function isRiskWhyIntent(q: string): boolean {
  return (
    q.includes('neden risk') ||
    (q.includes('riskli') && (q.includes('neden') || q.includes('niçin') || q.includes('niye'))) ||
    q.includes('neden uygun değil') ||
    (q.includes('öner') && (q.includes('ne') || q.includes('aksiyon') || q.includes('yap')))
  );
}

function isRiskRankIntent(q: string): boolean {
  return (
    q.includes('en riskli') ||
    q.includes('riskli veri') ||
    q.includes('risk sıral') ||
    (q.includes('riskli') && (q.includes('hangi') || q.includes('hangisi') || q.includes('kim')))
  );
}

function isQualityIntent(q: string): boolean {
  return (
    q.includes('kalite') ||
    q.includes('skor') ||
    q.includes('eksik') ||
    q.includes('yinelen') ||
    q.includes('tekrar') ||
    q.includes('format') ||
    q.includes('tutarsız') ||
    q.includes('tutarsiz')
  );
}

function isDashboardIntent(q: string): boolean {
  return (
    q.includes('kaç veri') ||
    q.includes('kac veri') ||
    q.includes('toplam veri') ||
    q.includes('genel durum') ||
    q.includes('özet') ||
    q.includes('ozet') ||
    q.includes('kontrol paneli') ||
    q.includes('dashboard') ||
    (q.includes('kaç') && q.includes('set'))
  );
}

function isAiSuitabilityIntent(q: string): boolean {
  return (
    q.includes('uygun değil') ||
    q.includes('uygun degil') ||
    (q.includes('ai') && q.includes('uygun')) ||
    (q.includes('yapay') && (q.includes('uygun') || q.includes('kullanıl') || q.includes('kullanil')))
  );
}

function isUpdateIntent(q: string): boolean {
  return q.includes('güncelleme') || q.includes('guncelleme') || q.includes('ne zaman');
}

function catalogOwnerReply(dataset: Dataset): ChatReply {
  const metrics = getQualityMetrics(dataset);
  const org = dataset.ownerOrg ? ` · ${dataset.ownerOrg}` : '';
  return {
    content: [
      `**${dataset.name}** veri setinin sahibi **${dataset.owner}**${org}.`,
      `E-posta: ${dataset.ownerEmail}`,
      `Kaynak sistem: **${dataset.sourceSystem}**`,
      `Hassasiyet: **${dataset.sensitivity}** · Durum: **${dataset.status}**`,
      `Kalite skoru: **%${dataset.qualityScore}** · Risk: **${dataset.riskLevel}**`,
      `Eksik veri: %${metrics.missingData} · Yinelenen: %${metrics.duplicates}`,
      `Son güncelleme: ${formatDateTimeDisplay(dataset.lastUpdated)}`,
      `\n_Kaynak: Veri Kataloğu_`,
    ].join('\n'),
    source: sourceOf(dataset),
    followUps: [
      `${dataset.name} neden riskli?`,
      `${dataset.name} kalite skoru?`,
      'En riskli veri seti hangisi?',
    ],
  };
}

function qualityReply(q: string, focused?: Dataset): ChatReply {
  if (focused && (q.includes('skor') || q.includes('kalite'))) {
    const metrics = getQualityMetrics(focused);
    return {
      content: [
        `**${focused.name}** kalite skoru **%${focused.qualityScore}** (risk: ${focused.riskLevel}).`,
        `Eksik veri %${metrics.missingData} · Yinelenen %${metrics.duplicates} · Format %${metrics.invalidFormat} · Tutarsız %${metrics.inconsistentData}.`,
        `\n_Kaynak: Veri Kalitesi_`,
      ].join('\n'),
      source: sourceOf(focused),
      followUps: [
        `${focused.name} sahibi kim?`,
        'En çok eksik veri hangi tabloda?',
        'En riskli veri seti hangisi?',
      ],
    };
  }

  if (q.includes('eksik') || q.includes('yinelen') || q.includes('tekrar')) {
    const ranked = [...liveDatasets()]
      .filter((d) => !isRetiredStatus(d.status))
      .sort((a, b) => {
        const ma = getQualityMetrics(a);
        const mb = getQualityMetrics(b);
        if (q.includes('yinelen') || q.includes('tekrar')) return mb.duplicates - ma.duplicates;
        return mb.missingData - ma.missingData;
      });
    const first = ranked[0];
    const second = ranked[1];
    const metric = q.includes('yinelen') || q.includes('tekrar') ? 'duplicates' : 'missingData';
    const label = metric === 'duplicates' ? 'yinelenen kayıt' : 'eksik veri';
    return {
      content: [
        `En yüksek ${label} oranı **${first.name}** tablosunda (%${getQualityMetrics(first)[metric]}).`,
        `İkinci: **${second.name}** (%${getQualityMetrics(second)[metric]}).`,
        `\n_Kaynak: Veri Kalitesi_`,
      ].join('\n'),
      source: sourceOf(first),
      followUps: [
        `${first.name} sahibi kim?`,
        'En riskli veri seti hangisi?',
        'Genel kalite skoru nedir?',
      ],
    };
  }

  const average = Number(
    (liveDatasets().reduce((sum, d) => sum + d.qualityScore, 0) / liveDatasets().length).toFixed(1),
  );
  const byQuality = [...liveDatasets()].sort((a, b) => b.qualityScore - a.qualityScore);
  const best = byQuality.slice(0, 3);
  const worst = [...byQuality].reverse().slice(0, 3);
  return {
    content: [
      `Kurum geneli ortalama kalite skoru: **%${average}**`,
      `En yüksek: ${best.map((d) => `${d.name} (%${d.qualityScore})`).join(', ')}`,
      `En düşük: ${worst.map((d) => `${d.name} (%${d.qualityScore})`).join(', ')}`,
      `\n_Kaynak: Veri Kalitesi_`,
    ].join('\n'),
    source: sourceOf(worst[0]),
    followUps: [
      'En riskli veri seti hangisi?',
      'En çok eksik veri hangi tabloda?',
      'Kaç veri seti var?',
    ],
  };
}

function riskRankReply(): ChatReply {
  const ranked = byRiskQuality();
  const first = ranked[0];
  const second = ranked[1];
  const metrics = getQualityMetrics(first);
  return {
    content: [
      `En riskli veri seti **${first.name}** (${first.riskLevel} risk, kalite skoru: %${first.qualityScore}).`,
      `İkinci sırada **${second.name}** (${second.riskLevel}, %${second.qualityScore}) yer alıyor.`,
      `${first.name} eksik veri %${metrics.missingData}, yinelenen %${metrics.duplicates}.`,
      `\n_Kaynak: Veri Kalitesi · En Riskli Veri Setleri_`,
    ].join('\n'),
    source: sourceOf(first),
    followUps: [
      `${first.name} neden riskli?`,
      `${first.name} sahibi kim?`,
      'Ne öneriyorsun?',
    ],
  };
}

function riskWhyReply(dataset: Dataset): ChatReply {
  const metrics = getQualityMetrics(dataset);
  const insight = liveInsights().find((i) => i.datasetId === dataset.id);
  const reasons = [
    `Risk seviyesi **${dataset.riskLevel}**, kalite skoru **%${dataset.qualityScore}**.`,
    `Hassasiyet: **${dataset.sensitivity}**.`,
    `Eksik veri %${metrics.missingData}, yinelenen %${metrics.duplicates}, boş alan %${metrics.nullFields}.`,
  ];
  if (insight) {
    reasons.push(`AI Analiz özeti: ${insight.description}`);
    reasons.push(`Öneri: ${insight.recommendedAction}`);
  } else if (!dataset.aiSuitability) {
    reasons.push(
      `YZ uygunluğu: uygun değil. ${dataset.aiCommentary.risks.slice(0, 2).join('; ')}.`,
    );
  }
  return {
    content: [`**${dataset.name}** neden dikkat gerektiriyor:`, ...reasons, `\n_Kaynak: AI Analiz Merkezi_`].join(
      '\n',
    ),
    source: sourceOf(dataset),
    followUps: [
      `${dataset.name} sahibi kim?`,
      'Ne öneriyorsun?',
      'En riskli veri seti hangisi?',
    ],
  };
}

function recommendationReply(dataset?: Dataset): ChatReply {
  const focus =
    dataset ??
    byRiskQuality()[0] ??
    liveDatasets().find((d) => d.riskLevel === 'Kritik') ??
    liveDatasets()[0];
  const related = liveInsights()
    .filter((i) => i.datasetId === focus.id || i.priority === 'Kritik' || i.priority === 'Yüksek')
    .slice(0, 3);
  const lines =
    related.length > 0
      ? related.map(
          (i) =>
            `• **${i.datasetName}**: ${i.recommendedAction} (etki: ${i.expectedImpact})`,
        )
      : focus.aiCommentary.recommendations.slice(0, 3).map((r) => `• ${r}`);
  return {
    content: [
      `Öncelikli aksiyonlar (${focus.name} odaklı):`,
      ...lines,
      `\n_Kaynak: AI Analiz Merkezi_`,
    ].join('\n'),
    source: sourceOf(focus),
    followUps: [
      `${focus.name} neden riskli?`,
      `${focus.name} sahibi kim?`,
      'En riskli veri seti hangisi?',
    ],
  };
}

function dashboardReply(): ChatReply {
  const active = liveDatasets().filter((d) => !isRetiredStatus(d.status));
  const average = Number(
    (liveDatasets().reduce((sum, d) => sum + d.qualityScore, 0) / liveDatasets().length).toFixed(1),
  );
  const critical = liveDatasets().filter((d) => d.riskLevel === 'Kritik').length;
  const topRisk = byRiskQuality()[0];
  return {
    content: [
      `Kontrol Paneli özeti:`,
      `• Toplam veri seti: **${liveDatasets().length}** (aktif: ${active.length})`,
      `• Ortalama kalite: **%${average}**`,
      `• Kritik veri seti: **${critical}**`,
      `• En riskli: **${topRisk.name}** (%${topRisk.qualityScore}, ${topRisk.riskLevel})`,
      `\n_Kaynak: Kontrol Paneli_`,
    ].join('\n'),
    source: sourceOf(topRisk),
    followUps: [
      'En riskli veri seti hangisi?',
      'Müşteri verisi sahibi?',
      'Genel kalite skoru nedir?',
    ],
  };
}

function findDatasetByName(name?: string): Dataset | undefined {
  if (!name) return undefined;
  const n = norm(name);
  return liveDatasets().find((d) => norm(d.name) === n);
}

function isFollowUpOwner(q: string): boolean {
  return (
    q.includes('peki') ||
    q.includes('ya onun') ||
    q.includes('bunun') ||
    q.includes('bu veri') ||
    q.includes('onun sahibi') ||
    q.includes('sahibi kim') ||
    q === 'sahibi kim?' ||
    q === 'sahibi kim' ||
    q === 'veri sahibi kim?' ||
    q === 'veri sahibi kim'
  );
}

export type ChatContext = {
  focusDatasetName?: string;
};

/**
 * Soru tipine göre modül yönlendirmesi:
 * sahip/kim → Veri Kataloğu
 * kalite/eksik → Veri Kalitesi
 * neden riskli/öneri → AI Analiz Merkezi
 * kaç veri seti/genel durum → Kontrol Paneli
 */
export function getChatResponse(question: string, context: ChatContext = {}): ChatReply {
  const q = norm(question);
  const mentioned = findDatasetInQuestion(q);
  const contextDataset = findDatasetByName(context.focusDatasetName);
  const focused = mentioned ?? (isReferentialQuestion(q) ? contextDataset : undefined);

  const withFocus = (reply: ChatReply, dataset?: Dataset): ChatReply => ({
    ...reply,
    focusDatasetName: dataset?.name ?? reply.source?.datasetName ?? context.focusDatasetName,
  });

  // 1) Veri Kataloğu — sahiplik (öncelikli; risk cevaplarına düşmesin)
  if (isOwnerIntent(q) || isFollowUpOwner(q)) {
    const target = focused ?? contextDataset;
    if (target) return withFocus(catalogOwnerReply(target), target);
    const lines = liveDatasets()
      .filter((d) => !isRetiredStatus(d.status))
      .slice(0, 8)
      .map((d) => `• **${d.name}** → ${d.owner}${d.ownerOrg ? ` (${d.ownerOrg})` : ''}`)
      .join('\n');
    return {
      content: `Veri sahipleri (Veri Kataloğu):\n${lines}\n\nBelirli bir set için örn. "Müşteri verisi sahibi?" diye sorun.`,
      followUps: [
        'Müşteri verisi sahibi?',
        'Personel verisi sahibi kim?',
        'En riskli veri seti hangisi?',
      ],
    };
  }

  // 2) AI Analiz — neden riskli / öneri
  if (isRiskWhyIntent(q) || q.includes('ne öner') || q.includes('öneriyor')) {
    if (q.includes('öner')) {
      const reply = recommendationReply(focused ?? contextDataset);
      return withFocus(reply, focused ?? contextDataset ?? byRiskQuality()[0]);
    }
    const target = focused ?? contextDataset ?? byRiskQuality()[0];
    return withFocus(riskWhyReply(target), target);
  }

  // 3) Veri Kalitesi — risk sıralaması
  if (isRiskRankIntent(q)) {
    const reply = riskRankReply();
    return withFocus(reply, byRiskQuality()[0]);
  }

  // 4) Veri Kalitesi — skor / eksik / boyutlar
  if (isQualityIntent(q)) {
    const reply = qualityReply(q, focused ?? contextDataset);
    return withFocus(reply, focused ?? contextDataset ?? byRiskQuality()[0]);
  }

  // 5) AI uygunluk
  if (isAiSuitabilityIntent(q)) {
    const unsuitable = liveDatasets().filter((d) => !d.aiSuitability && !isRetiredStatus(d.status));
    const suitable = liveDatasets().filter((d) => d.aiSuitability).slice(0, 3);
    const target = focused ?? contextDataset ?? unsuitable[0];
    return withFocus(
      {
        content: [
          focused || contextDataset
            ? `**${target.name}** yapay zekâ için ${target.aiSuitability ? '**uygun**' : '**uygun değil**'}. ${target.aiCommentary.summary}`
            : `YZ için uygun olmayan aktif setler: ${unsuitable.map((d) => `**${d.name}**`).join(', ')}.`,
          `Uygun adaylar: ${suitable.map((d) => `**${d.name}**`).join(', ')}.`,
          `\n_Kaynak: AI Analiz Merkezi_`,
        ].join('\n'),
        source: sourceOf(target),
        followUps: [
          `${target.name} neden riskli?`,
          `${target.name} sahibi kim?`,
          'Ne öneriyorsun?',
        ],
      },
      target,
    );
  }

  // 6) Güncelleme zamanı → Katalog
  if (isUpdateIntent(q)) {
    const target = focused ?? contextDataset;
    if (target) {
      return withFocus(
        {
          content: `**${target.name}** son güncelleme: **${formatDateTimeDisplay(target.lastUpdated)}** (teknik sorumlu: ${target.technicalOwner}).\n\n_Kaynak: Veri Kataloğu_`,
          source: sourceOf(target),
          followUps: [
            `${target.name} sahibi kim?`,
            `${target.name} kalite skoru?`,
            'Kaç veri seti var?',
          ],
        },
        target,
      );
    }
    const recent = [...liveDatasets()]
      .sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated))
      .slice(0, 5);
    return withFocus(
      {
        content: `Son güncellemeler:\n${recent
          .map((d) => `• **${d.name}** → ${formatDateTimeDisplay(d.lastUpdated)}`)
          .join('\n')}\n\n_Kaynak: Veri Kataloğu_`,
        source: sourceOf(recent[0]),
        followUps: [
          'Müşteri verisi sahibi?',
          'En riskli veri seti hangisi?',
          'Kaç veri seti var?',
        ],
      },
      recent[0],
    );
  }

  // 7) Kontrol Paneli
  if (isDashboardIntent(q)) {
    return withFocus(dashboardReply(), byRiskQuality()[0]);
  }

  // Odaklı veri seti adı geçtiyse katalog özeti
  if (focused) {
    return withFocus(catalogOwnerReply(focused), focused);
  }

  return {
    content:
      'GovernIQ AI Asistanıyım. Soruyu ilgili modüle yönlendiririm:\n• Sahiplik → Veri Kataloğu\n• Kalite / eksik veri / risk sırası → Veri Kalitesi\n• Neden riskli / öneri → AI Analiz Merkezi\n• Genel durum / kaç set → Kontrol Paneli\n\nÖrn. "Müşteri verisi sahibi?" veya "En riskli veri seti hangisi?"',
    followUps: [
      'Müşteri verisi sahibi?',
      'En riskli veri seti hangisi?',
      'Kaç veri seti var?',
      'Ne öneriyorsun?',
    ],
    focusDatasetName: context.focusDatasetName,
  };
}

/** "Peki sahibi kim?", "Bu veri neden riskli?" gibi göndermeli sorular */
function isReferentialQuestion(q: string): boolean {
  return (
    q.includes('peki') ||
    q.includes('ya ') ||
    q.includes('bu ') ||
    q.includes('bunun') ||
    q.includes('onun') ||
    q.includes('o veri') ||
    q.startsWith('sahibi') ||
    q.startsWith('neden') ||
    q.includes('ne öner')
  );
}

export const suggestedQuestions = [
  'Müşteri verisi sahibi?',
  'En riskli veri seti hangisi?',
  'Kaç veri seti var?',
  'En çok eksik veri hangi tabloda?',
  
];
