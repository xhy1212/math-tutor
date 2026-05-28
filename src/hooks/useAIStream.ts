// ============================================================
// useAIStream — 共享 AI 流式对话逻辑
// 抽取 doIntro / doPlan / send 中重复的流式循环
// ============================================================

import { useState, useRef, useCallback } from 'react';
import { streamChat, type ChatMessage } from '../services/ai/deepseek';
import { saveProgress, extractProgressFromReply } from '../services/learning/progress';
import type { LearningProgress } from '../services/ai/prompts';

interface UseAIStreamOptions {
  progress: LearningProgress | null;
  onProgressUpdate: (p: LearningProgress) => void;
}

/**
 * AI 流式回复 hook
 *
 * @returns streamReply — 核心流式循环：构建好的 history 直接传入
 * @returns thinking  — AI 正在回复中
 * @returns abort      — 中止当前请求
 */
export function useAIStream({ progress, onProgressUpdate }: UseAIStreamOptions) {
  const [thinking, setThinking] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  /** 发起流式请求，通过 onChunk 回调通知 token 累积 */
  const streamReply = useCallback(async (
    history: ChatMessage[],
    onChunk: (fullContent: string) => void,
    throttleMs = 0,
  ): Promise<string> => {
    const controller = new AbortController();
    abortRef.current = controller;
    setThinking(true);

    let fullContent = '';
    let lastFlush = 0;

    try {
      for await (const token of streamChat(history, { signal: controller.signal })) {
        fullContent += token;
        // throttleMs <= 0 表示每 token 都更新（无节流）
        const now = Date.now();
        if (throttleMs <= 0 || now - lastFlush > throttleMs) {
          lastFlush = now;
          onChunk(fullContent);
        }
      }
      onChunk(fullContent); // 最后一次确保完整内容

      // 提取并保存学习进度
      const updated = extractProgressFromReply(fullContent);
      if (updated) {
        const next = { ...progress ?? {} as any, ...updated };
        saveProgress(next);
        onProgressUpdate(next);
      }

      return fullContent;
    } finally {
      setThinking(false);
      abortRef.current = null;
    }
  }, [progress, onProgressUpdate]);

  const abort = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { streamReply, thinking, abort };
}
