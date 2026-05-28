import { useState, useEffect } from 'react';
import Onboarding from './components/onboarding/Onboarding';
import AppLayout from './components/layout/AppLayout';
import SideDrawer from './components/layout/SideDrawer';
import ChatView from './components/chat/ChatView';
import ProfilePage from './features/profile/ProfilePage';
import SettingsPage from './features/settings/SettingsPage';
import KnowledgePage from './features/knowledge/KnowledgePage';
import HistoryPage from './features/history/HistoryPage';
import NewConversationDialog from './components/chat/NewConversationDialog';
import { deleteMessages } from './services/storage/messageStorage';

type Page = 'chat' | 'knowledge' | 'history';

interface Conversation {
  id: string;
  title: string;
  date: string;
}

const CONVERSATIONS_KEY = 'math_tutor_conversations';

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (c: unknown) =>
        c &&
        typeof c === 'object' &&
        typeof (c as Conversation).id === 'string' &&
        typeof (c as Conversation).title === 'string',
    );
  } catch {
    return [];
  }
}

function saveConversations(convs: Conversation[]): void {
  localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(convs));
}

const INITIAL_CONV: Conversation = {
  id: '1',
  title: '新的学习对话',
  date: new Date().toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }),
};

let nextId = 2;

// 首次访问检查
const HAS_ONBOARDED_KEY = 'math_tutor_onboarded';

export default function App() {
  const [onboarded, setOnboarded] = useState(() => {
    return localStorage.getItem(HAS_ONBOARDED_KEY) === 'true';
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [page, setPage] = useState<Page>('chat');
  const [showNewConvDialog, setShowNewConvDialog] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [pickTopicMode, setPickTopicMode] = useState(false);

  // 对话管理（从 localStorage 恢复）
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const saved = loadConversations();
    if (saved.length > 0) {
      nextId = Math.max(...saved.map(c => parseInt(c.id, 10) || 0), 1) + 1;
      return saved;
    }
    return [INITIAL_CONV];
  });
  const [activeConvId, setActiveConvId] = useState(() => conversations[0]?.id ?? INITIAL_CONV.id);

  // 对话变更时持久化
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  // 完成引导
  const handleOnboardComplete = () => {
    localStorage.setItem(HAS_ONBOARDED_KEY, 'true');
    setOnboarded(true);
  };

  // 更新对话标题
  const handleTitleChange = (title: string) => {
    setConversations(prev =>
      prev.map(c => (c.id === activeConvId ? { ...c, title } : c)),
    );
  };

  // 删除对话
  const handleDeleteConversation = (id: string) => {
    deleteMessages(id);
    setConversations(prev => {
      if (prev.length <= 1) return prev;
      const next = prev.filter(c => c.id !== id);
      if (activeConvId === id) setActiveConvId(next[0]?.id ?? id);
      return next;
    });
  };

  // 侧边栏 "+" → 弹出选择面板
  const handleNewConversation = () => {
    setShowNewConvDialog(true);
  };

  // 真正创建新对话
  const createNewConversation = (title: string) => {
    const newConv: Conversation = {
      id: String(nextId++),
      title,
      date: new Date().toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }),
    };
    setConversations(prev => [newConv, ...prev]);
    setActiveConvId(newConv.id);
  };

  // 引导页（仅首次）
  if (!onboarded) {
    return <Onboarding onComplete={handleOnboardComplete} />;
  }

  // 设置（必须在个人中心之前判断，否则被挡住）
  if (showSettings) {
    return <SettingsPage onBack={() => { setShowSettings(false); setShowProfile(false); }} />;
  }

  // 个人中心
  if (showProfile) {
    return <ProfilePage onBack={() => setShowProfile(false)} onSettings={() => setShowSettings(true)} />;
  }

  return (
    <>
      <AppLayout
        onMenu={() => setDrawerOpen(true)}
        onProfile={() => setShowProfile(true)}
      >
        {page === 'knowledge' && <KnowledgePage onBack={() => setPage('chat')} />}
        {page === 'history' && <HistoryPage onBack={() => setPage('chat')} />}
        {(page === 'chat') && (
          <ChatView
            key={activeConvId}
            convId={activeConvId}
            onGalleryImage={dataUrl => setPendingImage(dataUrl)}
            onFirstMessage={handleTitleChange}
            pendingImage={pendingImage}
            onClearImage={() => setPendingImage(null)}
            startWithPlanning={pickTopicMode}
            onPlanningStarted={() => setPickTopicMode(false)}
          />
        )}
      </AppLayout>

      {/* 侧边抽屉 — 仅历史对话 */}
      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        conversations={conversations}
        activeId={activeConvId}
        onSelectConversation={id => {
          setActiveConvId(id);
          setPage('chat');
        }}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        onKnowledge={() => setPage('knowledge')}
        onHistory={() => setPage('history')}
      />

      {/* 新建对话面板 */}
      <NewConversationDialog
        open={showNewConvDialog}
        onClose={() => setShowNewConvDialog(false)}
        onGallery={() => {
          createNewConversation('图片学习');
        }}
        onUpload={() => {
          createNewConversation('资料学习');
        }}
        onPickTopic={() => {
          createNewConversation('制定学习计划');
          setPickTopicMode(true);
        }}
      />

    </>
  );
}
