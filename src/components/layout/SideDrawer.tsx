import { useState, useRef } from 'react';
import './SideDrawer.css';

interface Conversation {
  id: string;
  title: string;
  date: string;
}

interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
  conversations: Conversation[];
  activeId: string;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onKnowledge: () => void;
  onHistory: () => void;
}

export default function SideDrawer({
  open,
  onClose,
  conversations,
  activeId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onKnowledge,
  onHistory,
}: SideDrawerProps) {
  const [swipedId, setSwipedId] = useState<string | null>(null);
  const touchStart = useRef(0);
  const touchCurrent = useRef(0);

  const handleTouchStart = (_id: string, e: React.TouchEvent) => {
    touchStart.current = e.touches[0].clientX;
    touchCurrent.current = e.touches[0].clientX;
  };

  const handleTouchMove = (id: string, e: React.TouchEvent) => {
    touchCurrent.current = e.touches[0].clientX;
    const delta = touchStart.current - touchCurrent.current;
    if (delta > 40) {
      setSwipedId(id);
    } else if (delta < -20) {
      setSwipedId(null);
    }
  };

  const handleTouchEnd = () => {
    touchStart.current = 0;
    touchCurrent.current = 0;
  };

  return (
    <>
      {open && <div className="drawer-overlay" onClick={onClose} />}

      <aside className={`drawer ${open ? 'drawer--open' : ''}`}>
        <div className="drawer__header">
          <span className="drawer__brand">MathTutor</span>
        </div>

        <div className="drawer__section">
          <div className="drawer__section-header">
            <span className="drawer__section-title">历史对话</span>
            <button className="drawer__new-btn" onClick={onNewConversation} aria-label="新建对话">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
          </div>
          <div className="drawer__list">
            {conversations.map(conv => (
              <div
                key={conv.id}
                className="drawer__item-wrap"
                onTouchStart={e => handleTouchStart(conv.id, e)}
                onTouchMove={e => handleTouchMove(conv.id, e)}
                onTouchEnd={handleTouchEnd}
              >
                {/* 背后的删除按钮 */}
                <button
                  className={`drawer__delete ${swipedId === conv.id ? 'drawer__delete--show' : ''}`}
                  onClick={() => {
                    onDeleteConversation(conv.id);
                    setSwipedId(null);
                  }}
                >
                  删除
                </button>

                {/* 对话项 */}
                <button
                  className={`drawer__item ${swipedId === conv.id ? 'drawer__item--swiped' : ''} ${conv.id === activeId ? 'drawer__item--active' : ''}`}
                  onClick={() => {
                    if (swipedId === conv.id) {
                      setSwipedId(null);
                      return;
                    }
                    onSelectConversation(conv.id);
                    onClose();
                  }}
                >
                  <span className="drawer__item-title">{conv.title}</span>
                  <span className="drawer__item-date">{conv.date}</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 导航入口 */}
        <div className="drawer__nav">
          <button className="drawer__nav-item" onClick={() => { onKnowledge(); onClose(); }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="12" cy="5" r="2" /><circle cx="5" cy="12" r="2" /><circle cx="19" cy="12" r="2" /><circle cx="12" cy="19" r="2" />
              <line x1="12" y1="7" x2="5" y2="10" /><line x1="12" y1="7" x2="19" y2="10" /><line x1="5" y1="14" x2="12" y2="17" /><line x1="19" y1="14" x2="12" y2="17" />
            </svg>
            <span>知识图谱</span>
          </button>
          <button className="drawer__nav-item" onClick={() => { onHistory(); onClose(); }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
            </svg>
            <span>学习回顾</span>
          </button>
        </div>
      </aside>
    </>
  );
}
