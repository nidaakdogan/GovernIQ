import { useState } from 'react';
import { Outlet, useLocation, matchPath } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

const titles: { pattern: string; title: string; subtitle?: string }[] = [
  { pattern: '/', title: 'Kontrol Paneli' },
  { pattern: '/catalog/:id', title: 'Veri Seti Detayı' },
  {
    pattern: '/catalog',
    title: 'Veri Kataloğu',
  },
  { pattern: '/quality', title: 'Veri Kalitesi' },
  { pattern: '/ai-insights', title: 'AI Analiz Merkezi' },
  { pattern: '/ai-chat', title: 'AI Asistan' },
  { pattern: '/executive', title: 'Yönetici Özeti' },
];

function resolveTitle(pathname: string) {
  for (const item of titles) {
    if (matchPath({ path: item.pattern, end: true }, pathname)) {
      return item;
    }
  }
  return { title: 'GovernIQ' };
}

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const meta = resolveTitle(location.pathname);

  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-area">
        <Topbar
          title={meta.title}
          subtitle={'subtitle' in meta ? meta.subtitle : undefined}
          onMenuClick={() => setSidebarOpen(true)}
        />
        <main className="content">
          <div className="page-enter" key={location.pathname}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
