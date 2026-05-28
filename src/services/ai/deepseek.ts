// ============================================================
// DeepSeek V4 对话客户端（流式）
// MiMo 仅用于 OCR，对话全部走 DeepSeek
// ============================================================

import { getDeepSeekBase, DIRECT_KEYS } from './apiConfig';

interface ChatMessage {
  role: string;
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
}

interface StreamChunk {
  choices: Array<{ delta: { content?: string } }>;
}

function apiHeaders(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (DIRECT_KEYS.deepseek && !getDeepSeekBase().startsWith('/')) {
    h['Authorization'] = `Bearer ${DIRECT_KEYS.deepseek}`;
  }
  return h;
}

export async function* streamChat(
  messages: ChatMessage[],
  options?: { temperature?: number; maxTokens?: number; signal?: AbortSignal },
): AsyncGenerator<string> {
  const response = await fetch(`${getDeepSeekBase()}/chat/completions`, {
    method: 'POST',
    headers: apiHeaders(),
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages,
      stream: true,
      temperature: options?.temperature ?? 0.3,
      max_tokens: options?.maxTokens ?? 4096,
    }),
    signal: options?.signal,
  });

  if (!response.ok) {
    throw new Error('服务暂时不可用，请稍后重试');
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('无法读取响应流');

  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;
        const data = trimmed.slice(6);
        if (data === '[DONE]') return;

        try {
          const json: StreamChunk = JSON.parse(data);
          const token = json.choices?.[0]?.delta?.content;
          if (token) yield token;
        } catch { /* skip malformed lines */ }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function chat(
  messages: ChatMessage[],
  options?: { temperature?: number; maxTokens?: number },
): Promise<string> {
  const response = await fetch(`${getDeepSeekBase()}/chat/completions`, {
    method: 'POST',
    headers: apiHeaders(),
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages,
      stream: false,
      temperature: options?.temperature ?? 0.3,
      max_tokens: options?.maxTokens ?? 4096,
    }),
  });

  if (!response.ok) {
    throw new Error('服务暂时不可用，请稍后重试');
  }

  const json = await response.json();
  return json.choices?.[0]?.message?.content ?? '';
}
