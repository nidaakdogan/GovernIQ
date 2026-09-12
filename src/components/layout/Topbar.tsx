import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Bell,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { useCatalogModel, useLastDataSync } from '../../hooks/useCatalogModel';

interface TopbarProps {
  title: string;
  subtitle?: string;
  onMenuClick: () => void;
}

const alertIcon = {
  critical: AlertCircle,
  warning: AlertTriangle,
  success: CheckCircle2,
  info: Info,
};

export function Topbar({ title, subtitle, onMenuClick }: TopbarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { dailyAlerts } = useCatalogModel();
  const { lastDataSyncDisplay, syncDataNow } = useLastDataSync();

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!notifRef.current?.contains(target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSync = () => {
    if (syncing) return;
    setSyncing(true);
    window.setTimeout(() => {
      syncDataNow();
      setSyncing(false);
    }, 450);
  };

  return (
    <header className={`topbar ${subtitle ? 'topbar-with-subtitle' : ''}`}>
      <div className="topbar-left">
        <button className="menu-toggle" onClick={onMenuClick} aria-label="Menü">
          <Menu size={20} />
        </button>
        <div className="page-heading">
          <div className="page-title">{title}</div>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
      </div>
      <div className="topbar-right">
        <div className="topbar-sync" title="Tüm modüllerde ortak son senkronizasyon zamanı">
          <Clock size={14} aria-hidden />
          <div className="topbar-sync-text">
            <span className="topbar-sync-label">Son Veri Senkronizasyonu</span>
            <strong className="topbar-sync-value">{lastDataSyncDisplay}</strong>
          </div>
          <button
            type="button"
            className={`topbar-sync-btn${syncing ? ' is-syncing' : ''}`}
            onClick={handleSync}
            aria-label="Veriyi yenile"
            title="Veriyi Yenile"
            disabled={syncing}
          >
            <RefreshCw size={14} />
            <span>Yenile</span>
          </button>
        </div>

        <div className="notif-wrap" ref={notifRef}>
          <button
            className="close-btn"
            aria-label="Bildirimler"
            aria-expanded={notifOpen}
            onClick={() => setNotifOpen((v) => !v)}
          >
            <Bell size={16} />
            {dailyAlerts.length > 0 && <span className="notif-dot" />}
          </button>
          {notifOpen && (
            <div className="notif-dropdown">
              <div className="notif-dropdown-header">
                <strong>Akıllı Uyarılar</strong>
                <span className="badge badge-info">{dailyAlerts.length}</span>
              </div>
              <div className="notif-dropdown-list">
                {dailyAlerts.map((alert) => {
                  const Icon = alertIcon[alert.tone];
                  return (
                    <button
                      type="button"
                      key={alert.id}
                      className={`notif-item notif-${alert.tone}`}
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(alert.href);
                      }}
                    >
                      <Icon size={15} />
                      <span>{alert.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <div className="user-chip">
          <div className="avatar">NA</div>
          <span>Nida Akdoğan</span>
        </div>
      </div>
    </header>
  );
}
