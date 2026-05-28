import './NewConversationDialog.css';

interface NewConversationDialogProps {
  open: boolean;
  onClose: () => void;
  onGallery: () => void;
  onUpload: () => void;
  onPickTopic: () => void;
}

export default function NewConversationDialog({
  open,
  onClose,
  onGallery,
  onUpload,
  onPickTopic,
}: NewConversationDialogProps) {
  if (!open) return null;

  return (
    <div className="ncd-overlay" onClick={onClose}>
      <div className="ncd" onClick={e => e.stopPropagation()}>
        <p className="ncd__title">开始新的学习</p>
        <p className="ncd__desc">选择一种方式开始，AI 导师会带领你学习</p>

        <div className="ncd__options">
          <button className="ncd__option" onClick={() => { onGallery(); onClose(); }}>
            <div className="ncd__icon ncd__icon--camera">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
            </div>
            <span className="ncd__option-title">选择图片</span>
            <span className="ncd__option-desc">从相册选题，AI 识别后开始教学</span>
          </button>

          <button className="ncd__option" onClick={() => { onUpload(); onClose(); }}>
            <div className="ncd__icon ncd__icon--file">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                <path d="M14 2v6h6" />
              </svg>
            </div>
            <span className="ncd__option-title">上传文件</span>
            <span className="ncd__option-desc">上传 PDF 或笔记，AI 读取后教学</span>
          </button>

          <button className="ncd__option" onClick={() => { onPickTopic(); onClose(); }}>
            <div className="ncd__icon ncd__icon--topic">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
                <line x1="8" y1="7" x2="16" y2="7" />
                <line x1="8" y1="11" x2="14" y2="11" />
              </svg>
            </div>
            <span className="ncd__option-title">直接开始</span>
            <span className="ncd__option-desc">打开空白对话，自由提问学习</span>
          </button>
        </div>

        <button className="ncd__cancel" onClick={onClose}>取消</button>
      </div>
    </div>
  );
}
