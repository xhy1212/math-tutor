// ============================================================
// 消息持久化 — 每个对话独立存储
// ============================================================

interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

const MSG_PREFIX = 'math_tutor_msgs_';

export function loadMessages(convId: string): StoredMessage[] {
  try {
    const raw = localStorage.getItem(MSG_PREFIX + convId);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data;
  } catch {
    return [];
  }
}

export function saveMessages(convId: string, msgs: StoredMessage[]): void {
  try {
    localStorage.setItem(MSG_PREFIX + convId, JSON.stringify(msgs));
  } catch {
    // localStorage 满，静默失败
  }
}

export function deleteMessages(convId: string): void {
  try {
    localStorage.removeItem(MSG_PREFIX + convId);
  } catch {
    // 删除失败静默忽略
  }
}
