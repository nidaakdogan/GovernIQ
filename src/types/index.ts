export type Sensitivity = 'Herkese Açık' | 'Dahili' | 'Gizli' | 'Kısıtlı';
export type DatasetStatus =
  | 'Aktif'
  | 'Taslak'
  | 'Onay Bekliyor'
  | 'Revizyonda'
  | 'İnceleniyor'
  | 'Pasif'
  | 'Arşiv'
  | 'Kullanımdan Kaldırıldı';
export type RiskLevel = 'Düşük' | 'Orta' | 'Yüksek' | 'Kritik';
export type InsightSeverity = 'info' | 'warning' | 'critical' | 'success';
export type Priority = 'Düşük' | 'Orta' | 'Yüksek' | 'Kritik';
export type AiUsageVerdict = 'suitable' | 'conditional' | 'unsuitable';
export type QualityRuleStatus = 'Uygun' | 'Uyarı' | 'Kritik';

export interface SchemaColumn {
  name: string;
  dataType: string;
  description: string;
  nullable: boolean;
  sensitivity?: Sensitivity;
}

export interface FieldQualityIssue {
  field: string;
  issue: string;
  value: string;
  detail?: string;
  affectedRecords?: number;
}

export interface AICommentary {
  suitable: boolean;
  /** Koşullu / kesin uygun / uygun değil — yoksa suitable’dan türetilir */
  verdict?: AiUsageVerdict;
  summary: string;
  risks: string[];
  recommendations: string[];
  note?: string;
}

export interface QualityMetrics {
  missingData: number;
  duplicates: number;
  invalidFormat: number;
  nullFields: number;
  inconsistentData: number;
}

export interface Dataset {
  id: string;
  name: string;
  sourceSystem: string;
  owner: string;
  ownerEmail: string;
  /** Veri sahibinin birimi / organizasyonu */
  ownerOrg?: string;
  technicalOwner: string;
  dataSteward: string;
  sensitivity: Sensitivity;
  qualityScore: number;
  lastUpdated: string;
  status: DatasetStatus;
  description: string;
  usedInSystems: string[];
  usedInReports: string[];
  accessUserCount: number;
  /** Yetkili roller — yoksa hassasiyete göre türetilir */
  authorizedRoles?: string[];
  lastAccessDate?: string;
  schema: SchemaColumn[];
  fieldIssues: FieldQualityIssue[];
  aiCommentary: AICommentary;
  aiSuitability: boolean;
  riskLevel: RiskLevel;
  recordCount: number;
  qualityMetrics: QualityMetrics;
}

export type LineageNodeType =
  | 'source'
  | 'process'
  | 'storage'
  | 'warehouse'
  | 'bi'
  | 'output';

export interface LineageNodeMeta {
  /** Kısa birincil bilgi (ör. kayıt sayısı, işlem türü) */
  primary: string;
  /** İkincil bilgi (ör. son senkron, frekans) */
  secondary?: string;
}

export interface LineageNode {
  id: string;
  label: string;
  type: LineageNodeType;
  description: string;
  system?: string;
  meta?: LineageNodeMeta;
}

export interface LineageEdge {
  from: string;
  to: string;
  label?: string;
}

export interface LineageFlow {
  datasetId: string;
  summary: string;
  nodes: LineageNode[];
  edges: LineageEdge[];
  /** MVP’de gerçek entegrasyon değilse true */
  isDemo: boolean;
  /** Tüketim noktaları (GovernIQ, Power BI vb.) — kaynak sistem tekrarı yok */
  consumers: string[];
}

export interface GlossaryEntry {
  term: string;
  /** Tek cümlelik iş tanımı */
  businessDefinition: string;
  /** Bu veri setinin işteki kullanım amacı */
  usagePurpose: string;
  /** İlişkili iş süreçleri */
  relatedProcesses: string[];
  /** İlişkili iş kavramları / eş anlamlılar */
  relatedConcepts: string[];
  /** İlişkili politika adları (Politikalar sekmesine yönlendirir) */
  relatedPolicies: string[];
  domain: string;
}

export interface ChangeHistoryEntry {
  id: string;
  changedBy: string;
  change: string;
  timestamp: string;
  version: string;
  previousValue?: string;
  newValue?: string;
  automated?: boolean;
}

export interface DataPolicy {
  id: string;
  name: string;
  category: string;
  status: 'Yürürlükte' | 'Taslak';
  owner: string;
  lastReview: string;
  scope: string;
  summary: string;
  rules: string[];
}

export type DatasetDetailTab =
  | 'overview'
  | 'quality'
  | 'lineage'
  | 'glossary'
  | 'policies'
  | 'history';

export interface AIInsight {
  id: string;
  title: string;
  description: string;
  severity: InsightSeverity;
  category: string;
  datasetName?: string;
  datasetId?: string;
  timestamp: string;
  priority: Priority;
  confidence: number;
  riskLevel: RiskLevel;
  recommendedAction: string;
  expectedImpact: string;
}

export interface ChatSource {
  datasetName: string;
  qualityScore: number;
  owner: string;
}

export interface ChatReply {
  content: string;
  source?: ChatSource;
  followUps: string[];
  /** Yanıttan sonra konuşma bağlamında tutulacak veri seti */
  focusDatasetName?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  source?: ChatSource;
  followUps?: string[];
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  focusDatasetName?: string;
  /** Kullanıcı sabitlediğinde listenin üstünde kalır */
  pinned?: boolean;
  /** Manuel yeniden adlandırıldıysa otomatik başlık üretilmez */
  titleLocked?: boolean;
}

export interface ChatStoreState {
  sessions: ChatSession[];
  activeSessionId: string;
}

export interface KPIData {
  totalDatasets: number;
  qualityScore: number;
  criticalIssues: number;
  dataOwners: number;
  lastUpdate: string;
  aiRecommendations: number;
}

export interface DailyAlert {
  id: string;
  text: string;
  tone: 'critical' | 'warning' | 'success' | 'info';
  href: string;
}
