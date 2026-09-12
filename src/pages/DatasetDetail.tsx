import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Users,
  FileBarChart,
  Database,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  GitBranch,
  BookOpen,
  ScrollText,
  History,
  X,
  ChevronRight,
} from 'lucide-react';
import { useCatalogModel, useDataset } from '../hooks/useCatalogModel';
import {
  QUALITY_SCORE_HOVER,
  getAiUsageAssessment,
  getAuthorizedRoles,
  getColumnSensitivity,
  getCriticalProblems,
  getGlossaryForDataset,
  getHistoryForDataset,
  getLineageForDataset,
  getConsumerLineageNodes,
  getUpstreamLineageNodes,
  getPoliciesForDataset,
  getPolicyApplyReason,
  getQualityRuleRows,
  getRecommendedActions,
} from '../data/datasetDetail';
import type { ChangeHistoryEntry, DataPolicy, DatasetDetailTab, QualityRuleStatus } from '../types';
import { HoverAnchor } from '../components/charts/RichTooltip';
import {
  formatDateTimeDisplay,
  formatNumber,
  riskBadgeClass,
  scoreBadgeClass,
  sensitivityBadgeClass,
  statusBadgeClass,
} from '../utils/helpers';

const tabs: { id: DatasetDetailTab; label: string }[] = [
  { id: 'overview', label: 'Genel Bilgiler' },
  { id: 'quality', label: 'Veri Kalitesi' },
  { id: 'lineage', label: 'Veri Soy Ağacı' },
  { id: 'glossary', label: 'İş Sözlüğü' },
  { id: 'policies', label: 'Politikalar' },
  { id: 'history', label: 'Değişiklik Geçmişi' },
];

const lineageTypeLabel = {
  source: 'Kaynak',
  process: 'ETL',
  storage: 'Veritabanı',
  warehouse: 'Veri Ambarı',
  bi: 'BI',
  output: 'Tüketim',
} as const;

const RISK_HOVER = {
  title: 'Veri Seti Risk Seviyesi',
  description:
    'Veri setinin genel yönetişim/risk değerlendirmesidir. Kalite skoruna göre belirlenir ve katalog genelinde aynıdır.',
  compact: true,
};

const QUALITY_RULE_STATUS_HOVER = {
  title: 'Kalite Problemi Seviyesi',
  description:
    'İlgili kalite kuralının ihlal şiddetidir. Veri setinin genel risk seviyesinden bağımsızdır.',
  compact: true,
};

const QUALITY_SCORE_HOVER_CONTENT = {
  title: 'Kalite Skoru',
  description: QUALITY_SCORE_HOVER,
  compact: true,
};

function RuleStatusIcon({ status }: { status: QualityRuleStatus }) {
  if (status === 'Kritik') return <XCircle size={14} aria-hidden />;
  if (status === 'Uyarı') return <AlertTriangle size={14} aria-hidden />;
  return <CheckCircle2 size={14} aria-hidden />;
}

function isTab(value: string | null): value is DatasetDetailTab {
  return tabs.some((t) => t.id === value);
}

export function DatasetDetail() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const ds = useDataset(id);
  const { updateDataset, improveDatasetQuality } = useCatalogModel();
  const [selectedPolicy, setSelectedPolicy] = useState<DataPolicy | null>(null);
  const [selectedHistory, setSelectedHistory] = useState<ChangeHistoryEntry | null>(null);
  const [highlightedProblem, setHighlightedProblem] = useState<string | null>(null);
  const problemListRef = useRef<HTMLUListElement>(null);

  const tabParam = searchParams.get('tab');
  const activeTab: DatasetDetailTab = isTab(tabParam) ? tabParam : 'overview';

  const setTab = (tab: DatasetDetailTab) => {
    setSearchParams(tab === 'overview' ? {} : { tab }, { replace: true });
  };

  useEffect(() => {
    if (activeTab !== 'quality' || !highlightedProblem) return;
    const el = problemListRef.current?.querySelector(
      `[data-problem-key="${CSS.escape(highlightedProblem)}"]`,
    );
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeTab, highlightedProblem]);

  if (!ds) {
    return (
      <div className="card" style={{ padding: 40, textAlign: 'center' }}>
        <p style={{ marginBottom: 16 }}>Veri seti bulunamadı.</p>
        <Link to="/catalog" className="btn-primary">
          Kataloğa dön
        </Link>
      </div>
    );
  }

  const qualityRules = getQualityRuleRows(ds);
  const criticalProblems = getCriticalProblems(ds);
  const aiAssessment = getAiUsageAssessment(ds);
  const actions = getRecommendedActions(ds);
  const lineage = getLineageForDataset(ds);
  const glossary = getGlossaryForDataset(ds);
  const history = getHistoryForDataset(ds);
  const policies = getPoliciesForDataset(ds);
  const roles = getAuthorizedRoles(ds);
  const lastAccess = formatDateTimeDisplay(ds.lastAccessDate ?? ds.lastUpdated);
  const updatedDisplay = formatDateTimeDisplay(ds.lastUpdated);

  const openAction = (action: (typeof actions)[number]) => {
    if (action.targetTab === 'policies') {
      setHighlightedProblem(null);
      setTab('policies');
      return;
    }
    if (action.problemKey) {
      setHighlightedProblem(action.problemKey);
    }
    setTab('quality');
  };

  return (
    <div className="detail-page">
      <div className="detail-page-hero">
        <Link to="/catalog" className="back-link">
          <ArrowLeft size={16} />
          Veri Kataloğuna Dön
        </Link>
        <div className="detail-page-hero-main">
          <h1>{ds.name}</h1>
          <p>{ds.description}</p>
          <div className="detail-hero-meta-row">
            <span className={`badge ${statusBadgeClass(ds.status)}`}>{ds.status}</span>
            <span className={`badge ${sensitivityBadgeClass(ds.sensitivity)}`}>{ds.sensitivity}</span>
            <HoverAnchor content={RISK_HOVER}>
              {(bind) => (
                <span
                  className={`badge ${riskBadgeClass(ds.riskLevel)} detail-badge-tip`}
                  {...bind}
                >
                  Risk: {ds.riskLevel}
                </span>
              )}
            </HoverAnchor>
            <HoverAnchor content={QUALITY_SCORE_HOVER_CONTENT}>
              {(bind) => (
                <span
                  className={`badge ${scoreBadgeClass(ds.qualityScore)} detail-badge-tip`}
                  {...bind}
                >
                  Kalite: %{ds.qualityScore}
                </span>
              )}
            </HoverAnchor>
          </div>
          <div className="detail-hero-timestamps">
            <div className="detail-hero-updated">
              <Clock size={13} />
              Son Güncelleme: {updatedDisplay}
            </div>
            <div className="detail-hero-updated">
              <Users size={13} />
              Son Erişim: {lastAccess}
            </div>
          </div>
        </div>
      </div>

      <div className="detail-tabs" role="tablist" aria-label="Veri seti detay sekmeleri">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`detail-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="detail-tab-panel" role="tabpanel">
        {activeTab === 'overview' && (
          <>
            <div className="detail-sections-grid">
              <section className="card detail-section-card">
                <div className="card-header">
                  <div className="card-title">Temel Bilgiler</div>
                </div>
                <div className="card-body">
                  <div className="detail-row">
                    <span>Veri Sahibi</span>
                    <strong>{ds.owner}</strong>
                  </div>
                  <div className="detail-row">
                    <span>Veri Sorumlusu / Data Steward</span>
                    <strong>{ds.dataSteward}</strong>
                  </div>
                  <div className="detail-row">
                    <span>Teknik Sorumlu</span>
                    <strong>{ds.technicalOwner}</strong>
                  </div>
                  <div className="detail-row">
                    <span>Kaynak Sistem</span>
                    <strong>{ds.sourceSystem}</strong>
                  </div>
                  <div className="detail-row">
                    <span>Hassasiyet</span>
                    <span className={`badge ${sensitivityBadgeClass(ds.sensitivity)}`}>
                      {ds.sensitivity}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span>Durum</span>
                    <span className={`badge ${statusBadgeClass(ds.status)}`}>{ds.status}</span>
                  </div>
                  <div className="detail-row">
                    <span>Kayıt Sayısı</span>
                    <strong>{formatNumber(ds.recordCount)}</strong>
                  </div>
                  <div className="detail-row">
                    <span>Son Güncelleme</span>
                    <strong>{updatedDisplay}</strong>
                  </div>
                </div>
              </section>

              <section className="card detail-section-card detail-sync-card">
                <div className="card-header">
                  <div className="card-title">Merkezi Kayıt Güncellemesi</div>
                </div>
                <div className="card-body">
                  <p className="detail-sync-note">
                    Bu ekran tek doğruluk kaynağıdır. Burada yapılan değişiklik Katalog, Kalite,
                    Kontrol Paneli, AI Analiz, Asistan ve Yönetici Özeti’ne anında yansır. Global
                    senkron zamanı yalnızca üst bardaki Yenile ile güncellenir.
                  </p>
                  <div className="detail-sync-actions">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => improveDatasetQuality(ds.id, 84)}
                    >
                      Kaliteyi iyileştir → %84
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        const nextOwner =
                          ds.owner === 'Ayşe Yılmaz' ? 'Selin Aydın' : 'Ayşe Yılmaz';
                        updateDataset(
                          ds.id,
                          {
                            owner: nextOwner,
                            ownerEmail:
                              nextOwner === 'Ayşe Yılmaz'
                                ? 'ayse.yilmaz@sirket.com'
                                : 'selin.aydin@sirket.com',
                            ownerOrg:
                              nextOwner === 'Ayşe Yılmaz'
                                ? 'Pazarlama Direktörlüğü'
                                : 'Kurumsal Veri Ofisi',
                          },
                          {
                            changedBy: 'Nida Arslan',
                            change: 'Veri sahibi güncellendi',
                          },
                        );
                      }}
                    >
                      Veri sahibini değiştir
                    </button>
                  </div>
                </div>
              </section>

              <section className="card detail-section-card">
                <div className="card-header">
                  <div className="card-title">Kullanım ve Erişim</div>
                </div>
                <div className="card-body">
                  <div className="detail-row">
                    <span>Erişen kullanıcı</span>
                    <strong className="detail-inline-stat">
                      <Users size={14} />
                      {formatNumber(ds.accessUserCount)} aktif kullanıcı
                    </strong>
                  </div>
                  <div className="detail-usage-block">
                    <span className="detail-usage-label">Yetkili roller</span>
                    <ul className="detail-plain-list">
                      {roles.map((role) => (
                        <li key={role}>{role}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="detail-usage-block">
                    <span className="detail-usage-label">
                      <Database size={13} /> Bağlı sistemler
                    </span>
                    <ul className="detail-plain-list">
                      {ds.usedInSystems.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="detail-usage-block">
                    <span className="detail-usage-label">
                      <FileBarChart size={13} /> Bağlı raporlar
                    </span>
                    <ul className="detail-plain-list">
                      {ds.usedInReports.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="detail-row">
                    <span>Son erişim</span>
                    <strong>{lastAccess}</strong>
                  </div>
                </div>
              </section>
            </div>

            <section className="card detail-section-card" style={{ marginBottom: 0 }}>
              <div className="card-header">
                <div className="card-title">Şema</div>
              </div>
              <div className="card-body" style={{ paddingTop: 8 }}>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Kolon</th>
                        <th>İş açıklaması</th>
                        <th>Zorunlu mu?</th>
                        <th>Hassasiyet</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ds.schema.map((col) => (
                        <tr key={col.name} style={{ cursor: 'default' }}>
                          <td>
                            <span className="dataset-name">{col.name}</span>
                          </td>
                          <td style={{ color: '#5a6a7e' }}>{col.description}</td>
                          <td>{col.nullable ? 'Hayır' : 'Evet'}</td>
                          <td>
                            <span
                              className={`badge ${sensitivityBadgeClass(getColumnSensitivity(col, ds))}`}
                            >
                              {getColumnSensitivity(col, ds)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'quality' && (
          <div className="detail-quality-ops">
            <section className="card detail-quality-card">
              <div className="card-header">
                <div className="card-title">Veri Kalitesi Özeti</div>
                <HoverAnchor content={QUALITY_SCORE_HOVER_CONTENT}>
                  {(bind) => (
                    <span
                      className={`badge ${scoreBadgeClass(ds.qualityScore)} detail-badge-tip`}
                      {...bind}
                    >
                      Skor: %{ds.qualityScore}
                    </span>
                  )}
                </HoverAnchor>
              </div>
              <div className="card-body" style={{ paddingTop: 0 }}>
                <p className="detail-quality-context">
                  Toplam {formatNumber(ds.recordCount)} kayıt analiz edildi. Yüzdeler, ilgili kalite
                  kuralını ihlal eden kayıt oranını göstermektedir. Kayıt adetleri bu oranlardan
                  hesaplanır.
                </p>
                <table className="detail-rule-table">
                  <thead>
                    <tr>
                      <th>Kalite Kontrolü</th>
                      <th>Sonuç</th>
                      <th>Hedef</th>
                      <th>Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {qualityRules.map((rule) => (
                      <tr key={rule.label} title={rule.rule}>
                        <td>{rule.label}</td>
                        <td>%{rule.value}</td>
                        <td>≤ %{rule.target}</td>
                        <td>
                          <HoverAnchor content={QUALITY_RULE_STATUS_HOVER}>
                            {(bind) => (
                              <span
                                className={`detail-rule-status is-${rule.tone} detail-badge-tip`}
                                {...bind}
                              >
                                <RuleStatusIcon status={rule.status} />
                                {rule.status}
                              </span>
                            )}
                          </HoverAnchor>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card detail-quality-card">
              <div className="card-header">
                <div className="card-title">En Kritik Problemler</div>
              </div>
              <div className="card-body">
                <ul className="detail-problem-list" ref={problemListRef}>
                  {criticalProblems.map((problem) => (
                    <li
                      key={problem.key}
                      data-problem-key={problem.key}
                      className={
                        highlightedProblem === problem.key ? 'is-highlighted' : undefined
                      }
                    >
                      <span className="detail-problem-main">
                        {problem.label} — {formatNumber(problem.records)} kayıt (%
                        {Number.isInteger(problem.percent)
                          ? problem.percent
                          : problem.percent.toFixed(1)}
                        )
                      </span>
                      <span className="detail-problem-metric">{problem.metricLabel}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="card detail-quality-card">
              <div className="card-header">
                <div className="card-title">AI Kullanım Değerlendirmesi</div>
              </div>
              <div className="card-body">
                <div
                  className={`detail-ai-verdict is-${
                    aiAssessment.verdict === 'suitable'
                      ? 'ok'
                      : aiAssessment.verdict === 'conditional'
                        ? 'warn'
                        : 'no'
                  }`}
                >
                  {aiAssessment.verdict === 'suitable' ? (
                    <CheckCircle2 size={18} />
                  ) : aiAssessment.verdict === 'conditional' ? (
                    <AlertTriangle size={18} />
                  ) : (
                    <XCircle size={18} />
                  )}
                  <strong>{aiAssessment.title}</strong>
                </div>
                <p className="detail-ops-label">Nedenler</p>
                <ul className="detail-ops-list detail-ops-list-tight">
                  {aiAssessment.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                {aiAssessment.relatedPolicies.length > 0 && (
                  <>
                    <p className="detail-ops-label">İlgili politikalar</p>
                    <div className="detail-ai-policy-chips">
                      {aiAssessment.relatedPolicies.map((policy) => (
                        <button
                          key={policy.id}
                          type="button"
                          className="detail-ai-policy-chip"
                          onClick={() => {
                            setTab('policies');
                            setSelectedPolicy(policy);
                          }}
                        >
                          {policy.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <p className="detail-ops-label">Not</p>
                <p className="detail-ai-note">{aiAssessment.note}</p>
              </div>
            </section>

            <section className="card detail-quality-card">
              <div className="card-header">
                <div className="card-title">Önerilen Aksiyonlar</div>
              </div>
              <div className="card-body">
                <ol className="detail-action-list">
                  {actions.map((action) => (
                    <li key={action.id}>
                      <button
                        type="button"
                        className="detail-action-btn"
                        onClick={() => openAction(action)}
                      >
                        {action.text}
                        <ChevronRight size={14} />
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'lineage' && (
          <section className="card detail-section-card">
            <div className="card-header">
              <div className="card-title">
                <GitBranch size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                Veri Soy Ağacı
              </div>
            </div>
            <div className="card-body">
              {lineage.summary && (
                <p className="lineage-inline-summary">{lineage.summary}</p>
              )}
              <div className="detail-lineage-graph">
                <div className="detail-lineage-pipeline" aria-label="Kaynak ve işlem akışı">
                  {getUpstreamLineageNodes(lineage).map((node, index, list) => {
                    const isHub = index === list.length - 1;
                    return (
                      <div
                        key={node.id}
                        className={`detail-lineage-wrap${isHub ? ' is-hub' : ''}`}
                      >
                        <div className="detail-lineage-hub">
                          <div className="detail-lineage-node" data-type={node.type}>
                            <span>{lineageTypeLabel[node.type]}</span>
                            <strong>{node.label}</strong>
                            {node.meta?.primary && <em>{node.meta.primary}</em>}
                          </div>
                          {isHub && (
                            <div className="detail-lineage-fanout" aria-label="Hedef sistemler">
                              <span className="detail-lineage-branch-stem" aria-hidden />
                              <div className="detail-lineage-consumers">
                                {getConsumerLineageNodes(lineage).map((consumer) => (
                                  <div key={consumer.id} className="detail-lineage-leaf">
                                    <span className="detail-lineage-leaf-stem" aria-hidden />
                                    <div
                                      className="detail-lineage-node detail-lineage-node-consumer"
                                      data-type={consumer.type}
                                    >
                                      <span>{lineageTypeLabel[consumer.type]}</span>
                                      <strong>{consumer.label}</strong>
                                      {consumer.meta?.primary && <em>{consumer.meta.primary}</em>}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        {!isHub && (
                          <span className="detail-lineage-arrow" aria-hidden>
                            →
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'glossary' && (
          <section className="card detail-section-card">
            <div className="card-header">
              <div className="card-title">
                <BookOpen size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                İş Sözlüğü
              </div>
              <span className="badge badge-info">{glossary.domain}</span>
            </div>
            <div className="card-body">
              <div className="detail-glossary-term">
                <span className="detail-glossary-label">İş terimi</span>
                <h3>{glossary.term}</h3>
                <p>{glossary.businessDefinition}</p>
              </div>

              <div className="detail-glossary-block">
                <span className="detail-glossary-label">Kullanım amacı</span>
                <p>{glossary.usagePurpose}</p>
              </div>

              <h4 className="mini-heading">İlgili iş süreçleri</h4>
              <ul className="detail-plain-list">
                {glossary.relatedProcesses.map((process) => (
                  <li key={process}>{process}</li>
                ))}
              </ul>

              <h4 className="mini-heading" style={{ marginTop: 16 }}>
                İlgili kavramlar
              </h4>
              <ul className="detail-plain-list detail-plain-list-inline">
                {glossary.relatedConcepts.map((concept) => (
                  <li key={concept}>{concept}</li>
                ))}
              </ul>

              <h4 className="mini-heading" style={{ marginTop: 16 }}>
                İlgili politikalar
              </h4>
              {glossary.relatedPolicies.length > 0 ? (
                <ul className="detail-plain-list detail-plain-list-inline">
                  {glossary.relatedPolicies.map((policy) => (
                    <li key={policy}>
                      <button
                        type="button"
                        className="detail-glossary-policy-link"
                        onClick={() => setTab('policies')}
                      >
                        {policy}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="detail-glossary-empty">İlişkili politika bulunmuyor.</p>
              )}
            </div>
          </section>
        )}

        {activeTab === 'policies' && (
          <section className="card detail-section-card">
            <div className="card-header">
              <div className="card-title">
                <ScrollText size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                İlişkili Politikalar
              </div>
              <span className="badge badge-neutral">{policies.length} politika</span>
            </div>
            <div className="card-body">
              <div className="detail-policy-grid">
                {policies.map((policy) => (
                  <article key={policy.id} className="detail-policy-card">
                    <div className="detail-policy-top">
                      <span
                        className={`badge ${
                          policy.status === 'Yürürlükte' ? 'badge-success' : 'badge-warning'
                        }`}
                      >
                        {policy.status}
                      </span>
                    </div>
                    <h4>{policy.name}</h4>
                    <p className="detail-policy-summary">{policy.summary}</p>
                    <div className="detail-policy-meta">
                      <span>Sahip: {policy.owner}</span>
                    </div>
                    <button
                      type="button"
                      className="detail-policy-link"
                      onClick={() => setSelectedPolicy(policy)}
                    >
                      Detayı Gör
                      <ChevronRight size={14} />
                    </button>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'history' && (
          <section className="card detail-section-card">
            <div className="card-header">
              <div className="card-title">
                <History size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                Değişiklik Geçmişi
              </div>
            </div>
            <div className="card-body" style={{ paddingTop: 8 }}>
              <div className="table-wrap">
                <table className="data-table detail-history-table">
                  <thead>
                    <tr>
                      <th>Versiyon</th>
                      <th>Kim değiştirdi</th>
                      <th>Ne değişti</th>
                      <th>Ne zaman</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((entry) => (
                      <tr
                        key={entry.id}
                        className="detail-history-row"
                        onClick={() => setSelectedHistory(entry)}
                      >
                        <td>
                          <code className="type-code">{entry.version}</code>
                        </td>
                        <td>
                          <strong>
                            {entry.automated
                              ? `${entry.changedBy} — Otomatik`
                              : entry.changedBy}
                          </strong>
                          {entry.automated && (
                            <span className="badge badge-neutral detail-auto-badge">Sistem</span>
                          )}
                        </td>
                        <td style={{ color: '#5a6a7e' }}>{entry.change}</td>
                        <td>{formatDateTimeDisplay(entry.timestamp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </div>

      {selectedPolicy && (
        <>
          <div className="detail-overlay" onClick={() => setSelectedPolicy(null)} />
          <aside className="detail-panel ai-ops-detail">
            <div className="detail-header">
              <div>
                <span className="badge badge-neutral">{selectedPolicy.category}</span>
                <h2>{selectedPolicy.name}</h2>
                <p>
                  {selectedPolicy.status} · Son inceleme:{' '}
                  {formatDateTimeDisplay(selectedPolicy.lastReview)}
                </p>
              </div>
              <button
                className="close-btn"
                onClick={() => setSelectedPolicy(null)}
                aria-label="Kapat"
              >
                <X size={16} />
              </button>
            </div>
            <div className="detail-body">
              <div className="ai-ops-detail-block">
                <span>Uygulanma nedeni</span>
                <p>{getPolicyApplyReason(selectedPolicy, ds)}</p>
              </div>
              <div className="ai-ops-detail-block">
                <span>Özet</span>
                <p>{selectedPolicy.summary}</p>
              </div>
              <div className="ai-ops-detail-block">
                <span>Kurallar</span>
                <ul className="bullet-list">
                  {selectedPolicy.rules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
              </div>
              <div className="ai-ops-detail-grid">
                <div>
                  <span>Sahip</span>
                  <strong>{selectedPolicy.owner}</strong>
                </div>
                <div>
                  <span>Kapsam</span>
                  <strong>{selectedPolicy.scope}</strong>
                </div>
              </div>
            </div>
          </aside>
        </>
      )}

      {selectedHistory && (
        <>
          <div className="detail-overlay" onClick={() => setSelectedHistory(null)} />
          <aside className="detail-panel ai-ops-detail">
            <div className="detail-header">
              <div>
                <code className="type-code">{selectedHistory.version}</code>
                <h2>{selectedHistory.change}</h2>
                <p>
                  {selectedHistory.changedBy}
                  {selectedHistory.automated ? ' · Otomatik' : ''} ·{' '}
                  {formatDateTimeDisplay(selectedHistory.timestamp)}
                </p>
              </div>
              <button
                className="close-btn"
                onClick={() => setSelectedHistory(null)}
                aria-label="Kapat"
              >
                <X size={16} />
              </button>
            </div>
            <div className="detail-body">
              <div className="detail-diff-grid">
                <div className="detail-diff-box">
                  <span>Önceki değer</span>
                  <strong>{selectedHistory.previousValue ?? '—'}</strong>
                </div>
                <div className="detail-diff-box is-new">
                  <span>Yeni değer</span>
                  <strong>{selectedHistory.newValue ?? '—'}</strong>
                </div>
              </div>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
