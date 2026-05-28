// ============================================================
// 核心知识库服务 — 持久化教材资料，注入 AI 上下文
// ============================================================

export interface KnowledgeEntry {
  id: string;
  name: string;
  type: 'image' | 'pdf';
  content: string;       // OCR 或 PDF 提取的文本
  addedAt: string;
}

const KB_KEY = 'math_tutor_knowledge_base';

export function loadKnowledgeBase(): KnowledgeEntry[] {
  try {
    const raw = localStorage.getItem(KB_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter((e: unknown) =>
      e && typeof e === 'object' && typeof (e as KnowledgeEntry).content === 'string',
    );
  } catch {
    return [];
  }
}

export function saveKnowledgeBase(entries: KnowledgeEntry[]): void {
  try {
    localStorage.setItem(KB_KEY, JSON.stringify(entries));
  } catch {
    // localStorage 满，静默失败
  }
}

export function addKnowledgeEntry(entry: KnowledgeEntry): void {
  const all = loadKnowledgeBase();
  // 避免重复 — 同 ID 或同名去重
  if (all.some(e => e.id === entry.id || e.name === entry.name)) return;
  all.push(entry);
  saveKnowledgeBase(all);
}

export function removeKnowledgeEntry(id: string): void {
  saveKnowledgeBase(loadKnowledgeBase().filter(e => e.id !== id));
}

/** 获取知识库文本摘要，用于注入 system prompt */
export function getKnowledgeContext(): string {
  const entries = loadKnowledgeBase();
  if (entries.length === 0) return '';

  const parts = entries.map(e =>
    `[${e.name}]\n${e.content.slice(0, 2000)}${e.content.length > 2000 ? '...(截断)' : ''}`,
  );
  return `## 教学参考资料\n以下是你正在使用的教材/资料内容，请基于这些内容进行教学：\n\n${parts.join('\n\n')}`;
}
