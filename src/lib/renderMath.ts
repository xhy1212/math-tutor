// ============================================================
// Markdown + LaTeX 渲染工具
// ============================================================

import katex from 'katex';
import 'katex/dist/katex.min.css';
import DOMPurify from 'dompurify';

function renderMath(text: string): string {
  // 隐藏进度标记
  let html = text.replace(/<!--PROGRESS\{[\s\S]*?\}-->/g, '');

  // 统一 LaTeX 格式
  // \[...\] → $$...$$
  html = html.replace(/\\\[([\s\S]*?)\\\]/g, (_, f) => `$$${f}$$`);
  // \(...\) → $...$
  html = html.replace(/\\\(([\s\S]*?)\\\)/g, (_, f) => `$${f}$`);
  // \begin{...}...\end{...} → $$...$$
  html = html.replace(/\\begin\{([^}]*)\}([\s\S]*?)\\end\{\1\}/g, (_, _env, f) => `$$${f}$$`);

  // 处理块级公式 $$...$$
  html = html.replace(/\$\$([\s\S]*?)\$\$/g, (_, formula) => {
    try {
      return katex.renderToString(formula.trim(), { displayMode: true, throwOnError: false, strict: 'warn' });
    } catch {
      return `<span class="math-raw">${formula.trim()}</span>`;
    }
  });
  // 处理行内公式 $...$
  html = html.replace(/\$([^$]+?)\$/g, (_, formula) => {
    try {
      return katex.renderToString(formula.trim(), { displayMode: false, throwOnError: false, strict: 'warn' });
    } catch {
      return `<span class="math-raw">${formula.trim()}</span>`;
    }
  });

  // Markdown 基础渲染（在 LaTeX 处理之后，避免误匹配公式内的 *）
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // 处理换行
  html = html.replace(/\n\n/g, '<br/><br/>');
  html = html.replace(/\n/g, '<br/>');
  // XSS 消毒（保留 KaTeX 必需的 style/aria-hidden 和 MathML 标签）
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'strong', 'em', 'code', 'br', 'span', 'div', 'ol', 'li', 'p',
      'table', 'tr', 'td', 'th', 'thead', 'tbody',
      'h1', 'h2', 'h3', 'h4', 'blockquote', 'a',
      // KaTeX 兼容：MathML 标签
      'math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'mfrac', 'msqrt', 'msup',
      'msub', 'mover', 'munder', 'mtable', 'mtr', 'mtd', 'mspace', 'annotation',
      'menclose', 'mpadded', 'mstyle', 'merror', 'mphantom',
    ],
    ALLOWED_ATTR: [
      'class', 'style', 'aria-hidden', 'xmlns', 'encoding', 'href', 'target',
    ],
  });
}

export function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export default renderMath;
