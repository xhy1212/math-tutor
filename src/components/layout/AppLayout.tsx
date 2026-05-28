import type { ReactNode } from 'react';
import './AppLayout.css';

interface AppLayoutProps {
  children: ReactNode;
  onMenu: () => void;
  onProfile: () => void;
}

export default function AppLayout({ children, onMenu, onProfile }: AppLayoutProps) {
  return (
    <div className="layout">
      {/* 顶栏 */}
      <header className="layout__header">
        <button className="layout__menu-btn" onClick={onMenu} aria-label="菜单">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        <span className="layout__brand">MathTutor</span>
        <button className="layout__avatar" onClick={onProfile} aria-label="个人中心">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
          </svg>
        </button>
      </header>

      {/* 内容 */}
      <main className="layout__content" aria-label="主内容区">
        {children}
      </main>
    </div>
  );
}
