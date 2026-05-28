import './SettingsPage.css';

interface SettingsPageProps {
  onBack: () => void;
}

export default function SettingsPage({ onBack }: SettingsPageProps) {

  const handleClear = () => {
    if (confirm('确定清除所有本地数据？此操作不可撤销。')) {
      Object.keys(localStorage)
        .filter(k => k.startsWith('math_tutor_'))
        .forEach(k => localStorage.removeItem(k));
      window.location.reload();
    }
  };

  return (
    <div className="settings">
      <header className="settings__header">
        <button className="settings__back" onClick={onBack} aria-label="返回">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <span className="settings__title">设置</span>
        <div className="settings__spacer" />
      </header>

      <div className="settings__body">

        {/* 数据管理 */}
        <section className="settings__section">
          <h3 className="settings__section-title">数据管理</h3>
          <button className="settings__danger-btn" onClick={handleClear}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 6h18" />
              <path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
            </svg>
            清除所有数据
          </button>
        </section>

        {/* 关于 */}
        <section className="settings__section">
          <h3 className="settings__section-title">关于</h3>
          <div className="settings__about">
            <span>MathTutor</span>
            <span className="settings__version">v0.1.0</span>
          </div>
          <p className="settings__about-desc">
            AI 驱动的个性化高等数学学习助手
          </p>
        </section>
      </div>
    </div>
  );
}
