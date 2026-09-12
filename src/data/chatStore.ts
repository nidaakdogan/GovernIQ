import type { ChatMessage, ChatSession, ChatStoreState } from '../types';

const STORAGE_KEY = 'governiq-ai-chat-v1';

function nowIso() {
  return new Date().toISOString();
}

function createSession(): ChatSession {
  const stamp = nowIso();
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'Yeni sohbet',
    createdAt: stamp,
    updatedAt: stamp,
    messages: [],
  };
}

/** İlk kullanıcı mesajından kurumsal, anlamlı sohbet başlığı üretir */
export function generateChatTitle(question: string): string {
  const q = question.toLocaleLowerCase('tr-TR');

  if (
    q.includes('en riskli') ||
    q.includes('riskli veri') ||
    q.includes('risk sıral') ||
    (q.includes('risk') && (q.includes('hangi') || q.includes('neden')))
  ) {
    return '⚠️ Riskli veri setleri';
  }

  if (q.includes('müşteri') || q.includes('musteri') || q.includes('crm')) {
    return '👤 Müşteri veri analizi';
  }

  if (q.includes('personel') || q.includes('çalışan') || q.includes('calisan') || q.includes(' ik ')) {
    return '👤 Personel veri analizi';
  }

  if (
    q.includes('katalog') ||
    q.includes('kataloğ') ||
    q.includes('sözlük') ||
    q.includes('sozluk') ||
    q.includes('veri seti list')
  ) {
    return '📁 Veri kataloğu sorguları';
  }

  if (
    q.includes('kalite') ||
    q.includes('skor') ||
    q.includes('eksik') ||
    q.includes('yinelen') ||
    q.includes('tutarsız') ||
    q.includes('tutarsiz')
  ) {
    if (q.includes('özet') || q.includes('ozet') || q.includes('bugün') || q.includes('bugun')) {
      return '📊 Bugünkü kalite özeti';
    }
    return '📊 Veri kalitesi analizi';
  }

  if (q.includes('sahip') || q.includes('owner') || q.includes('sorumlu')) {
    return '👤 Veri sahipliği sorgusu';
  }

  if (
    q.includes('özet') ||
    q.includes('ozet') ||
    q.includes('genel durum') ||
    q.includes('kontrol paneli') ||
    q.includes('dashboard')
  ) {
    return '📊 Bugünkü kalite özeti';
  }

  if (q.includes('politika') || q.includes('uyumluluk') || q.includes('gdpr')) {
    return '🛡️ Uyumluluk ve politikalar';
  }

  const clean = question.trim().replace(/\s+/g, ' ');
  if (clean.length <= 34) return `💬 ${clean}`;
  return `💬 ${clean.slice(0, 32)}…`;
}

function isDefaultTitle(title: string): boolean {
  return title === 'Yeni sohbet' || /^Sohbet \d+$/.test(title);
}

function sortSessions(sessions: ChatSession[]): ChatSession[] {
  return [...sessions].sort((a, b) => {
    const pin = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pin !== 0) return pin;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

function readStore(): ChatStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const session = createSession();
      return { sessions: [session], activeSessionId: session.id };
    }
    const parsed = JSON.parse(raw) as ChatStoreState;
    if (!parsed.sessions?.length) {
      const session = createSession();
      return { sessions: [session], activeSessionId: session.id };
    }
    if (!parsed.sessions.some((s) => s.id === parsed.activeSessionId)) {
      parsed.activeSessionId = parsed.sessions[0].id;
    }
    parsed.sessions = sortSessions(parsed.sessions);
    return parsed;
  } catch {
    const session = createSession();
    return { sessions: [session], activeSessionId: session.id };
  }
}

function writeStore(state: ChatStoreState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function loadChatStore(): ChatStoreState {
  const state = readStore();
  writeStore(state);
  return state;
}

export function getActiveSession(state: ChatStoreState): ChatSession {
  return state.sessions.find((s) => s.id === state.activeSessionId) ?? state.sessions[0];
}

export function createNewChat(state: ChatStoreState): ChatStoreState {
  const session = createSession();
  const next: ChatStoreState = {
    sessions: sortSessions([session, ...state.sessions]),
    activeSessionId: session.id,
  };
  writeStore(next);
  return next;
}

export function selectChat(state: ChatStoreState, sessionId: string): ChatStoreState {
  if (!state.sessions.some((s) => s.id === sessionId)) return state;
  const next = { ...state, activeSessionId: sessionId };
  writeStore(next);
  return next;
}

export function deleteChat(state: ChatStoreState, sessionId: string): ChatStoreState {
  const remaining = state.sessions.filter((s) => s.id !== sessionId);
  if (remaining.length === 0) {
    const session = createSession();
    const next = { sessions: [session], activeSessionId: session.id };
    writeStore(next);
    return next;
  }
  const activeSessionId =
    state.activeSessionId === sessionId ? remaining[0].id : state.activeSessionId;
  const next = { sessions: sortSessions(remaining), activeSessionId };
  writeStore(next);
  return next;
}

export function renameChat(
  state: ChatStoreState,
  sessionId: string,
  title: string,
): ChatStoreState {
  const trimmed = title.trim();
  if (!trimmed) return state;
  const next: ChatStoreState = {
    ...state,
    sessions: sortSessions(
      state.sessions.map((session) =>
        session.id === sessionId
          ? { ...session, title: trimmed, titleLocked: true, updatedAt: nowIso() }
          : session,
      ),
    ),
  };
  writeStore(next);
  return next;
}

export function togglePinChat(state: ChatStoreState, sessionId: string): ChatStoreState {
  const next: ChatStoreState = {
    ...state,
    sessions: sortSessions(
      state.sessions.map((session) =>
        session.id === sessionId
          ? { ...session, pinned: !session.pinned, updatedAt: nowIso() }
          : session,
      ),
    ),
  };
  writeStore(next);
  return next;
}

export function clearAllChats(): ChatStoreState {
  const session = createSession();
  const next = { sessions: [session], activeSessionId: session.id };
  writeStore(next);
  return next;
}

export function updateActiveSession(
  state: ChatStoreState,
  patch: {
    messages: ChatMessage[];
    focusDatasetName?: string;
  },
): ChatStoreState {
  const next: ChatStoreState = {
    ...state,
    sessions: sortSessions(
      state.sessions.map((session) => {
        if (session.id !== state.activeSessionId) return session;

        let title = session.title;
        if (!session.titleLocked) {
          const firstUser = patch.messages.find((m) => m.role === 'user');
          const hadUser = session.messages.some((m) => m.role === 'user');
          if (firstUser && (!hadUser || isDefaultTitle(session.title))) {
            title = generateChatTitle(firstUser.content);
          }
        }

        return {
          ...session,
          messages: patch.messages,
          focusDatasetName: patch.focusDatasetName ?? session.focusDatasetName,
          updatedAt: nowIso(),
          title,
        };
      }),
    ),
  };
  writeStore(next);
  return next;
}
