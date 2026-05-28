// ============================================================
// MessageContextMenu — 长按 / 右键消息浮动菜单
// ============================================================

interface Message {
  id: string;
  content: string;
}

interface Props {
  x: number;
  y: number;
  messageId: string;
  messages: Message[];
  onCopy: (content: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export default function MessageContextMenu({ x, y, messageId, messages, onCopy, onDelete, onClose }: Props) {
  return (
    <div className="chat__ctx-overlay" onClick={onClose}>
      <div className="chat__ctx-menu" style={{ left: x - 60, top: y - 80 }}>
        <button
          className="chat__ctx-item"
          onClick={() => {
            const msg = messages.find(m => m.id === messageId);
            if (msg) onCopy(msg.content);
          }}
        >
          复制
        </button>
        <button className="chat__ctx-item chat__ctx-item--danger" onClick={() => onDelete(messageId)}>
          删除
        </button>
      </div>
    </div>
  );
}
