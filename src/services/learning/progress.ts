// ============================================================
// 学习进度管理 — localStorage 持久化
// ============================================================

import type { LearningProgress } from '../../services/ai/prompts';

const PROGRESS_KEY = 'math_tutor_progress';

export function loadProgress(): LearningProgress | null {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    // 基本校验
    if (!data || typeof data.topic !== 'string') return null;
    return {
      studentName: data.studentName || '',
      topic: data.topic || '',
      completed: data.completed || [],
      current: data.current || '',
      next: data.next || '',
      weakPoints: data.weakPoints || [],
      lastStudyAt: data.lastStudyAt || '',
    };
  } catch {
    return null;
  }
}

export function saveProgress(progress: LearningProgress): void {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify({
    ...progress,
    lastStudyAt: new Date().toLocaleString('zh-CN', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    }),
  }));
}

export function clearProgress(): void {
  localStorage.removeItem(PROGRESS_KEY);
}

/**
 * 从 AI 的最后一条回复中提取学习进度摘要
 * AI 在每轮教学结束时应该输出一个 JSON 块来更新进度
 * 格式：<!--PROGRESS{"topic":"...","completed":[...],"current":"...","next":"...","weakPoints":[...]}-->
 */
export function extractProgressFromReply(content: string): Partial<LearningProgress> | null {
  const match = content.match(/<!--PROGRESS(\{[\s\S]*?\})-->/);
  if (!match) return null;
  try {
    const data = JSON.parse(match[1]);
    // 校验：所有字符串字段不得包含 HTML 标签
    const fields = ['studentName', 'topic', 'current', 'next'] as const;
    for (const f of fields) {
      if (typeof data[f] === 'string' && /<[^>]*>/.test(data[f])) {
        data[f] = data[f].replace(/<[^>]*>/g, '');
      }
    }
    if (Array.isArray(data.completed)) {
      data.completed = data.completed.map((s: string) => typeof s === 'string' ? s.replace(/<[^>]*>/g, '') : s);
    }
    if (Array.isArray(data.weakPoints)) {
      data.weakPoints = data.weakPoints.map((s: string) => typeof s === 'string' ? s.replace(/<[^>]*>/g, '') : s);
    }
    return data;
  } catch {
    return null;
  }
}
