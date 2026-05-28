// ============================================================
// 图片 OCR — MiMo-V2.5（开发代理 / APK 直连自适应）
// ============================================================

import { getMiMoBase, DIRECT_KEYS } from './apiConfig';

export async function ocrImage(imageDataUrl: string): Promise<string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (DIRECT_KEYS.mimo && !getMiMoBase().startsWith('/')) {
    headers['Authorization'] = `Bearer ${DIRECT_KEYS.mimo}`;
  }

  const response = await fetch(`${getMiMoBase()}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: 'mimo-v2.5',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: '识别图片中的所有文字和数学公式。公式用 LaTeX 格式（行内 $...$ 或块级 $$...$$）。只输出识别内容，不要解释。' },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ],
      max_tokens: 1024,
      stream: false,
    }),
  });

  if (!response.ok) {
    throw new Error('图片识别失败，请重试');
  }

  const json = await response.json();
  return json.choices?.[0]?.message?.content ?? '';
}
