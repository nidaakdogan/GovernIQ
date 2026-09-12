import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, MouseEvent as ReactMouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Hexagon,
  Send,
  ArrowUpRight,
  Plus,
  Trash2,
  Search,
  MoreVertical,
  Pin,
  Pencil,
} from 'lucide-react';
import { getChatResponse, suggestedQuestions } from '../data/chatEngine';
import {
  clearAllChats,
  createNewChat,
  deleteChat,
  getActiveSession,
  loadChatStore,
  renameChat,
  selectChat,
  togglePinChat,
  updateActiveSession,
} from '../data/chatStore';
import { useCatalogModel } from '../hooks/useCatalogModel';
import type { ChatMessage, ChatSession, ChatSource, ChatStoreState } from '../types';

const quickPrompts = suggestedQuestions.slice(0, 4);

function riskBadgeClass(risk: string) {
  if (risk === 'Kritik' || risk === 'Yüksek') return 'badge-danger';
  if (risk === 'Orta') return 'badge-warning';
  return 'badge-success';
}

function renderContent(content: string) {
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}

function formatLastActive(iso: string): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();
    const time = date.toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    if (sameDay) return time;
    return date.toLocaleString('tr-TR', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function sessionMeta(session: ChatSession): string {
  const count = session.messages.length;
  const label = count === 0 ? 'Henüz mesaj yok' : `${count} mesaj`;
  if (count === 0) return label;
  return `${label} • Son aktif ${formatLastActive(session.updatedAt)}`;
}

function SourceMeta({
  source,
  onOpen,
}: {
  source: ChatSource;
  onOpen: () => void;
}) {
  const { datasets } = useCatalogModel();
  const dataset = datasets.find((d) => d.name === source.datasetName);

  return (
    <div className="chat-source-meta">
      <div className="chat-meta-badges">
        <span className="chat-meta-badge chat-meta-badge-dataset">{source.datasetName}</span>
        <span className="chat-meta-badge chat-meta-badge-quality">%{source.qualityScore}</span>
        {dataset && (
          <span className={`chat-meta-badge badge ${riskBadgeClass(dataset.riskLevel)}`}>
            {dataset.riskLevel}
          </span>
        )}
      </div>
      <button type="button" className="chat-detail-btn" onClick={onOpen}>
        Detaya Git
        <ArrowUpRight size={10} />
      </button>
    </div>
  );
}

export function AIChat() {
  const navigate = useNavigate();
  const { datasets } = useCatalogModel();
  const [store, setStore] = useState<ChatStoreState>(() => loadChatStore());
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuSessionId, setMenuSessionId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeSession = useMemo(() => getActiveSession(store), [store]);
  const messages = activeSession.messages;

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return store.sessions;
    return store.sessions.filter((session) => {
      if (session.title.toLocaleLowerCase('tr-TR').includes(q)) return true;
      return session.messages.some((m) =>
        m.content.toLocaleLowerCase('tr-TR').includes(q),
      );
    });
  }, [store.sessions, searchQuery]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing, activeSession.id]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [activeSession.id]);

  useEffect(() => {
    if (!menuSessionId) return;
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuSessionId(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuSessionId(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuSessionId]);

  const persistMessages = (nextMessages: ChatMessage[], focusDatasetName?: string) => {
    setStore((prev) =>
      updateActiveSession(prev, {
        messages: nextMessages,
        focusDatasetName,
      }),
    );
  };

  const ask = (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || typing) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const withUser = [...messages, userMsg];
    persistMessages(withUser, activeSession.focusDatasetName);
    setInput('');
    setTyping(true);

    const focusDatasetName = activeSession.focusDatasetName;

    window.setTimeout(() => {
      const reply = getChatResponse(trimmed, { focusDatasetName });
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: reply.content,
        timestamp: new Date().toISOString(),
        source: reply.source,
        followUps: reply.followUps,
      };
      persistMessages([...withUser, assistantMsg], reply.focusDatasetName);
      setTyping(false);
      inputRef.current?.focus();
    }, 900 + Math.random() * 600);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(input);
  };

  const handleNewChat = () => {
    if (typing) return;
    setMenuSessionId(null);
    setStore((prev) => createNewChat(prev));
    setInput('');
  };

  const handleSelectChat = (session: ChatSession) => {
    if (typing || session.id === activeSession.id) return;
    setMenuSessionId(null);
    setStore((prev) => selectChat(prev, session.id));
    setInput('');
  };

  const handleRename = (session: ChatSession) => {
    setMenuSessionId(null);
    const next = window.prompt('Sohbeti yeniden adlandır', session.title);
    if (next === null) return;
    const trimmed = next.trim();
    if (!trimmed) return;
    setStore((prev) => renameChat(prev, session.id, trimmed));
  };

  const handlePin = (sessionId: string) => {
    setMenuSessionId(null);
    setStore((prev) => togglePinChat(prev, sessionId));
  };

  const handleDeleteChat = (sessionId: string) => {
    setMenuSessionId(null);
    if (typing) return;
    if (!window.confirm('Bu sohbet silinsin mi?')) return;
    setStore((prev) => deleteChat(prev, sessionId));
  };

  const handleClearAll = () => {
    if (typing) return;
    setMenuSessionId(null);
    if (!window.confirm('Tüm sohbet geçmişi silinsin mi?')) return;
    setStore(clearAllChats());
    setInput('');
  };

  const openMenu = (sessionId: string, e: ReactMouseEvent) => {
    e.stopPropagation();
    setMenuSessionId((prev) => (prev === sessionId ? null : sessionId));
  };

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
  const followUps = lastAssistant?.followUps?.slice(0, 4) ?? [];
  const isEmpty = messages.length === 0;
  const chips = isEmpty ? quickPrompts : followUps;

  return (
    <div className="chat-page">
      <div className="chat-shell has-history">
        <aside className="chat-history" aria-label="Sohbet geçmişi">
          <div className="chat-history-header">
            <strong>Sohbetler ({store.sessions.length})</strong>
          </div>

          <div className="chat-history-toolbar">
            <button type="button" className="chat-history-new" onClick={handleNewChat}>
              <Plus size={16} strokeWidth={2.4} />
              Yeni Sohbet
            </button>

            <label className="chat-history-search">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Sohbet ara..."
                aria-label="Sohbet ara"
              />
            </label>
          </div>

          <div className="chat-history-list">
            {filteredSessions.length === 0 ? (
              <div className="chat-history-empty">Eşleşen sohbet bulunamadı</div>
            ) : (
              filteredSessions.map((session) => {
                const active = session.id === activeSession.id;
                const menuOpen = menuSessionId === session.id;
                return (
                  <div
                    key={session.id}
                    className={`chat-history-card${active ? ' is-active' : ''}${
                      session.pinned ? ' is-pinned' : ''
                    }${menuOpen ? ' is-menu-open' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectChat(session)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectChat(session);
                      }
                    }}
                  >
                    <div className="chat-history-card-main">
                      <div className="chat-history-card-title-row">
                        <span className="chat-history-card-title">{session.title}</span>
                        {session.pinned && (
                          <Pin size={12} className="chat-history-pin" aria-label="Sabitlenmiş" />
                        )}
                      </div>
                      <span className="chat-history-card-meta">{sessionMeta(session)}</span>
                    </div>

                    <div
                      className="chat-history-menu-wrap"
                      ref={menuOpen ? menuRef : undefined}
                    >
                      <button
                        type="button"
                        className="chat-history-menu-btn"
                        aria-label="Sohbet işlemleri"
                        aria-expanded={menuOpen}
                        onClick={(e) => openMenu(session.id, e)}
                      >
                        <MoreVertical size={15} />
                      </button>

                      {menuOpen && (
                        <div
                          className="chat-history-menu"
                          role="menu"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleRename(session)}
                          >
                            <Pencil size={13} />
                            Yeniden Adlandır
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handlePin(session.id)}
                          >
                            <Pin size={13} />
                            {session.pinned ? 'Sabitlemeyi Kaldır' : 'Sabitle'}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="is-danger"
                            onClick={() => handleDeleteChat(session.id)}
                          >
                            <Trash2 size={13} />
                            Sil
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="chat-history-footer">
            <button type="button" className="chat-history-clear" onClick={handleClearAll}>
              <Trash2 size={14} />
              Geçmişi Temizle
            </button>
          </div>
        </aside>

        <div className="chat-panel">
          <div
            className={`chat-messages${isEmpty ? ' is-empty' : ' has-thread'}`}
            role="log"
            aria-live="polite"
          >
            {isEmpty && !typing && (
              <div className="chat-welcome">
                <div className="chat-welcome-avatar" aria-hidden="true">
                  <Hexagon size={20} strokeWidth={2.4} />
                </div>
                <h2>GovernIQ AI Asistan</h2>
                <p>
                  Veri katalogu, kalite ve veri yönetişimi hakkında soru sorabilirsiniz. Sohbet
                  geçmişiniz sayfalar arasında ve yenilemede korunur.
                </p>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className={`chat-row ${msg.role}`}>
                {msg.role === 'assistant' ? (
                  <div className="chat-avatar chat-avatar-ai" aria-hidden="true">
                    <Hexagon size={15} strokeWidth={2.4} />
                  </div>
                ) : (
                  <div className="chat-avatar chat-avatar-user" aria-hidden="true">
                    NA
                  </div>
                )}

                <div className="chat-message-body">
                  <div className={`chat-bubble ${msg.role}${msg.source ? ' has-meta' : ''}`}>
                    <div className="chat-bubble-text">{renderContent(msg.content)}</div>
                    {msg.role === 'assistant' && msg.source && (
                      <SourceMeta
                        source={msg.source}
                        onOpen={() => {
                          const match = datasets.find((d) => d.name === msg.source?.datasetName);
                          if (match) navigate(`/catalog/${match.id}`);
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}

            {typing && (
              <div className="chat-row assistant">
                <div className="chat-avatar chat-avatar-ai" aria-hidden="true">
                  <Hexagon size={15} strokeWidth={2.4} />
                </div>
                <div className="chat-typing-block">
                  <span className="chat-typing-dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="chat-typing-label">Yanıt oluşturuluyor…</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="chat-composer">
            {chips.length > 0 && !typing && (
              <div className="chat-suggestions" aria-label="Önerilen sorular">
                {chips.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="chat-suggestion-chip"
                    onClick={() => ask(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            <form className="chat-input-area" onSubmit={onSubmit}>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Veri katalogu, veri kalitesi veya veri yönetişimi hakkında sorun…"
                disabled={typing}
                aria-label="Mesaj"
              />
              <button
                className="btn-primary chat-send-btn"
                type="submit"
                disabled={typing || !input.trim()}
                aria-label="Gönder"
              >
                <Send size={22} />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
