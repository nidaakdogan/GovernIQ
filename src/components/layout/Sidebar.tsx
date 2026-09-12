import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Database,
  ShieldCheck,
  Sparkles,
  MessageSquare,
  FileBarChart,
  Hexagon,
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Kontrol Paneli', icon: LayoutDashboard, end: true },
  { to: '/catalog', label: 'Veri Kataloğu', icon: Database },
  { to: '/quality', label: 'Veri Kalitesi', icon: ShieldCheck },
  { to: '/ai-insights', label: 'AI Analiz Merkezi', icon: Sparkles },
  { to: '/ai-chat', label: 'AI Asistan', icon: MessageSquare },
  { to: '/executive', label: 'Yönetici Özeti', icon: FileBarChart },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Hexagon size={20} strokeWidth={2.5} />
          </div>
          <div className="brand-text">
            <h1>GovernIQ</h1>
            <span className="brand-tagline">Kurumsal Veri Yönetişimi</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <item.icon size={20} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">GovernIQ v1.0 · Kurumsal MVP</div>
      </aside>
    </>
  );
}
