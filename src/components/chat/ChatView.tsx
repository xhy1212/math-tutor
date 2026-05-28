import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import DOMPurify from 'dompurify';
import { streamChat } from '../../services/ai/deepseek';
import { buildSystemPromptWithProgress } from '../../services/ai/prompts';
import { pickFromGallery } from '../../services/camera';
import { ocrImage } from '../../services/ai/qwen';
import { loadProgress, saveProgress, extractProgressFromReply } from '../../services/learning/progress';
import { getKnowledgeContext } from '../../services/storage/knowledgeBase';
import { loadMessages, saveMessages } from '../../services/storage/messageStorage';
import './ChatView.css';

// ============================================================
// ChatView — AI 对话主界面
// ============================================================

// 消息类型
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;        // Markdown 文本，LaTeX 用 $...$ 或 $$...$$
  timestamp: number;
}


// ===== 工具函数 =====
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
  // 粗体 **text**
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // 行内代码 `text`
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // 处理换行：连续两个换行 → 段落分隔
  html = html.replace(/\n\n/g, '<br/><br/>');
  html = html.replace(/\n/g, '<br/>');
  // XSS 消毒（保留 KaTeX 必需的 style/aria-hidden 和 MathML 标签）
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'strong', 'em', 'code', 'br', 'span', 'div', 'ol', 'li', 'p',
      'table', 'tr', 'td', 'th', 'thead', 'tbody',
      'h1', 'h2', 'h3', 'h4', 'blockquote', 'a',
      // KaTeX 兼容：MathML 标签（用于公式的无障碍回退）
      'math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'mfrac', 'msqrt', 'msup',
      'msub', 'mover', 'munder', 'mtable', 'mtr', 'mtd', 'mspace', 'annotation',
      'menclose', 'mpadded', 'mstyle', 'merror', 'mphantom',
    ],
    ALLOWED_ATTR: [
      'class',
      'style',       // KaTeX 必须：内联样式用于公式精确定位
      'aria-hidden', // KaTeX 必须：无障碍属性
      'xmlns',       // MathML 必须：XML 命名空间
      'encoding',    // MathML annotation 必须
      'href',        // 链接安全（DOMPurify 已过滤 javascript:）
      'target',      // 链接打开方式
    ],
  });
}

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// ============================================================
// 组件
// ============================================================
interface ChatViewProps {
  convId: string;
  onGalleryImage?: (dataUrl: string) => void;
  onFirstMessage?: (title: string) => void;
  pendingImage?: string | null;
  onClearImage?: () => void;
  startWithPlanning?: boolean;
  onPlanningStarted?: () => void;
}

export default function ChatView({
  convId,
  onGalleryImage,
  onFirstMessage,
  pendingImage,
  onClearImage,
  startWithPlanning,
  onPlanningStarted,
}: ChatViewProps) {
  // 从 localStorage 恢复消息
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = loadMessages(convId);
    return saved.length > 0 ? saved : [];
  });

  // 消息变化时持久化
  useEffect(() => {
    if (messages.length > 0) {
      saveMessages(convId, messages);
    }
  }, [messages, convId]);
  const [input, setInput] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false); // 同步防重入屏障（ref 无延迟，避免 state 闭包竞态）
  const longPressTimer = useRef<ReturnType<typeof setTimeout>>();
  // 记录此对话是否已经设置过标题（跨 send 调用持久，加载已有消息的对话也标记为 true）
  const hasTitle = useRef(messages.length > 0);
  const messagesEnd = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 学习上下文（用 state 才能实时更新进度）
  const [progress, setProgress] = useState(() => loadProgress());
  const systemPrompt = useMemo(
    () => buildSystemPromptWithProgress([], progress),
    [progress],
  );

  // 键盘弹起时自动把输入框滚入视野
  useEffect(() => {
    const handleResize = () => {
      if (document.activeElement === inputRef.current) {
        setTimeout(() => {
          inputRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
        }, 200);
      }
    };
    const vp = window.visualViewport;
    if (vp) {
      vp.addEventListener('resize', handleResize);
      return () => vp.removeEventListener('resize', handleResize);
    }
  }, []);
  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  // AI 主动说第一句话（仅当没有历史消息时）
  useEffect(() => {
    if (startWithPlanning) return;
    const saved = loadMessages(convId);
    if (saved.length > 0) return; // 已有历史消息，不发开场白

    let cancelled = false;
    const doIntro = async () => {
      // 给予 StrictMode cleanup + re-mount 一个微小延迟
      await new Promise(r => setTimeout(r, 50));
      if (cancelled) return;

      setThinking(true);
      const introMsg: Message = { id: genId(), role: 'assistant', content: '', timestamp: Date.now() };
      setMessages([introMsg]);

      const history = [
        { role: 'system' as const, content: systemPrompt + '\n\n## 当前任务\n你刚刚和这位学生建立了联系。请主动自我介绍，用 2-3 句话：你是谁、你能怎么帮他学高数、问他今天想学什么。自然一点，不要太啰嗦。' },
        { role: 'user' as const, content: '你好' },
      ];

      try {
        let fullContent = '';
        for await (const token of streamChat(history)) {
          if (cancelled) return;
          fullContent += token;
          setMessages(prev => prev.map(m => m.id === introMsg.id ? { ...m, content: fullContent } : m));
        }
      } catch {
        if (!cancelled) {
          setMessages(prev => prev.map(m => m.id === introMsg.id ? { ...m, content: '你好！我是你的高数学习导师。有什么想学的，随时告诉我。' } : m));
        }
      } finally {
        if (!cancelled) setThinking(false);
      }
    };

    doIntro();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 规划模式：AI 主动发起学习规划提问
  useEffect(() => {
    if (!startWithPlanning) return;
    onPlanningStarted?.();

    let cancelled = false;
    const doPlan = async () => {
      setThinking(true);
      const planMsg: Message = {
        id: genId(),
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
      };
      setMessages([planMsg]);

      const history = [
        { role: 'system' as const, content: systemPrompt + '\n\n## 当前任务\n学生选择了「制定学习计划」。请主动向他提问：\n1. 想学什么知识点？（如果学生已经说过，直接确认）\n2. 目前的基础怎样？\n3. 想用几天学完？\n\n根据他的回答，帮他制定一个每日学习计划，并用 PROGRESS 标记存档。' },
        { role: 'user' as const, content: '我想开始系统学习' },
      ];

      try {
        let fullContent = '';
        for await (const token of streamChat(history)) {
          if (cancelled) return;
          fullContent += token;
          setMessages(prev =>
            prev.map(m => (m.id === planMsg.id ? { ...m, content: fullContent } : m)),
          );
        }
        if (cancelled) return;
        const updated = extractProgressFromReply(fullContent);
        if (updated) {
          const next = { ...progress ?? {} as any, ...updated };
          saveProgress(next);
          setProgress(next);
        }
      } catch (err) {
        const errorText = err instanceof Error ? err.message : '请求失败';
        setMessages(prev =>
          prev.map(m => (m.id === planMsg.id ? { ...m, content: `抱歉，${errorText}` } : m)),
        );
      } finally {
        setThinking(false);
      }
    };

    doPlan();
    return () => { cancelled = true; };
  }, [startWithPlanning]); // eslint-disable-line react-hooks/exhaustive-deps

  // 发送消息
  const send = useCallback(async () => {
    // 双重防重入：ref 同步即时拦住快速双击，state 兜底拦住异步间隙
    if (sendingRef.current || thinking) return;
    const text = input.trim();
    if (!text && !pendingImage) return; // 有图片时可发空文本
    sendingRef.current = true;
    const displayText = text || '📷';
    const userMsg: Message = { id: genId(), role: 'user', content: displayText, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setThinking(true);

    // 第一条消息 → 自动生成标题
    if (!hasTitle.current && onFirstMessage) {
      const baseText = text || (pendingImage ? '图片题目' : '新的对话');
      const title = baseText.length > 15 ? baseText.slice(0, 15) + '...' : baseText;
      onFirstMessage(title);
      hasTitle.current = true;
    }

    // 构建消息历史
    // 注入知识库内容
    const kbCtx = getKnowledgeContext();
    const fullSystemPrompt = kbCtx ? `${systemPrompt}\n\n${kbCtx}` : systemPrompt;

    const history: Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }> = [
      { role: 'system', content: fullSystemPrompt },
    ];
    const convMessages = messages.filter(m => m.id !== 'welcome');
    convMessages.forEach(m => {
      history.push({ role: m.role, content: m.content });
    });

    // 最后一条用户消息：如果有待发送图片，先 OCR 再用文本发送
    if (pendingImage && onClearImage) {
      let ocrText = '';
      try {
        ocrText = await ocrImage(pendingImage);
      } catch {
        // OCR 失败就只发文本，不附带识别结果标签
      }
      const userContent = text
        ? (ocrText ? `${text}\n\n[图片识别结果]\n${ocrText}`.trim() : text)
        : (ocrText ? `请帮我看看这道题：\n\n${ocrText}`.trim() : '请帮我看看这道题');
      history.push({ role: 'user', content: userContent });
      onClearImage();
    } else {
      history.push({ role: 'user', content: text });
    }

    // 流式调用 DeepSeek（带节流和可中止）
    const controller = new AbortController();
    abortRef.current = controller;
    const aiMsgId = genId();
    setMessages(prev => [...prev, { id: aiMsgId, role: 'assistant', content: '', timestamp: Date.now() }]);

    try {
      let fullContent = '';
      let lastFlush = 0;
      for await (const token of streamChat(history, { signal: controller.signal })) {
        fullContent += token;
        const now = Date.now();
        if (now - lastFlush > 60) { // 60ms 节流
          lastFlush = now;
          setMessages(prev =>
            prev.map(m => (m.id === aiMsgId ? { ...m, content: fullContent } : m)),
          );
        }
      }
      // 最后一次确保完整内容
      setMessages(prev =>
        prev.map(m => (m.id === aiMsgId ? { ...m, content: fullContent } : m)),
      );

      // 从 AI 回复中提取进度并实时更新
      const updated = extractProgressFromReply(fullContent);
      if (updated) {
        const next = { ...progress ?? {} as any, ...updated };
        saveProgress(next);
        setProgress(next);
      }
    } catch (err) {
      const errorText = err instanceof Error ? err.message : '请求失败，请稍后重试';
      setMessages(prev =>
        prev.map(m => (m.id === aiMsgId ? { ...m, content: `抱歉，${errorText}` } : m)),
      );
    } finally {
      setThinking(false);
      sendingRef.current = false;
    }
  }, [input, messages, onFirstMessage, pendingImage, onClearImage, thinking, systemPrompt, progress]);

  // 长按消息
  const handleTouchStart = (msgId: string, e: React.TouchEvent) => {
    longPressTimer.current = setTimeout(() => {
      const touch = e.touches[0];
      setContextMenu({ id: msgId, x: touch.clientX, y: touch.clientY });
    }, 500);
  };

  const handleTouchEnd = () => {
    clearTimeout(longPressTimer.current);
  };

  // 复制消息（保留原始 Markdown 文本）
  const copyMessage = (msg: Message) => {
    navigator.clipboard.writeText(msg.content).catch(() => {});
    setContextMenu(null);
  };

  // 删除消息（带确认）
  const deleteMessage = (id: string) => {
    setContextMenu(null);
    setTimeout(() => {
      if (confirm('确定删除这条消息？')) {
        setMessages(prev => prev.filter(m => m.id !== id));
      }
    }, 100);
  };


  // 桌面端右键菜单 + onClick fallback
  const handleContextMenu = (msg: Message, e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ id: msg.id, x: e.clientX, y: e.clientY });
  };

  // 拍照 — 直接调相机
  const handleCamera = async () => {
    try {
      const { takePhoto, compressImage } = await import('../../services/camera');
      const dataUrl = await takePhoto();
      const compressed = await compressImage(dataUrl, 1920);
      onGalleryImage?.(compressed);
    } catch {
      // 用户取消
    }
  };

  // 相册选图
  const handleGallery = async () => {
    try {
      const dataUrl = await pickFromGallery();
      const { compressImage } = await import('../../services/camera');
      const compressed = await compressImage(dataUrl, 1920);
      onGalleryImage?.(compressed);
    } catch {
      // 用户取消
    }
  };


  return (
    <div className="chat">
      {/* ===== 消息区 ===== */}
      <div className="chat__messages">
        {/* 3D 星际轨道 — 始终居中，消息覆盖其上 */}
        <div className="cosmos">
          <div className="cosmos__scene">
            <div className="cosmos__orbit cosmos__orbit--1"><div className="cosmos__particle" /></div>
            <div className="cosmos__orbit cosmos__orbit--2"><div className="cosmos__particle" /></div>
            <div className="cosmos__orbit cosmos__orbit--3"><div className="cosmos__particle" /></div>
            <div className="cosmos__orbit cosmos__orbit--4"><div className="cosmos__particle" /></div>
            <div className="cosmos__core"><div className="cosmos__core-inner" /></div>
          </div>
          <div className="cosmos__star cosmos__star--1" />
          <div className="cosmos__star cosmos__star--2" />
          <div className="cosmos__star cosmos__star--3" />
          <div className="cosmos__star cosmos__star--4" />
          <div className="cosmos__star cosmos__star--5" />
          <div className="cosmos__star cosmos__star--6" />
          <div className="cosmos__star cosmos__star--7" />
          <div className="cosmos__star cosmos__star--8" />
          <div className="cosmos__star cosmos__star--9" />
          <div className="cosmos__star cosmos__star--10" />
        </div>

        {messages.length === 0 && !thinking ? (
          <div className="chat__empty" />
        ) : (
          messages.map(msg => (
            <div
              key={msg.id}
              className={`chat__msg chat__msg--${msg.role}`}
              onTouchStart={e => handleTouchStart(msg.id, e)}
              onTouchEnd={handleTouchEnd}
              onTouchMove={handleTouchEnd}
              onContextMenu={e => handleContextMenu(msg, e)}
            >
              {msg.role === 'assistant' && (
                <div className="chat__avatar">
                  <svg width="18" height="18" viewBox="0 0 64 64" fill="none">
                    <path d="M28 12C20 20 16 30 16 40C16 46 20 52 28 52C32 52 36 48 36 44C36 40 34 38 32 38C30 38 28 40 28 42" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
                    <circle cx="44" cy="44" r="2" fill="currentColor" opacity="0.6"/>
                    <circle cx="48" cy="38" r="1.5" fill="currentColor" opacity="0.4"/>
                    <circle cx="46" cy="50" r="1" fill="currentColor" opacity="0.3"/>
                    <circle cx="42" cy="35" r="1" fill="currentColor" opacity="0.25"/>
                  </svg>
                </div>
              )}
              <div className="chat__bubble">
                {msg.content ? (
                  <span dangerouslySetInnerHTML={{ __html: renderMath(msg.content) }} />
                ) : (
                  <span className="chat__thinking">
                    <span className="chat__thinking-dot" />
                    <span className="chat__thinking-dot" />
                    <span className="chat__thinking-dot" />
                  </span>
                )}
              </div>
            </div>
          ))
        )}
        {/* AI 思考中 — 三点跃动在消息气泡内部 */}
        {/* AI 思考中 — 仅三点跃动，无头像 */}
        {thinking && !messages.some(m => m.role === 'assistant' && m.content === '') && (
          <div className="chat__msg chat__msg--assistant">
            <div className="chat__thinking">
              <span className="chat__thinking-dot" />
              <span className="chat__thinking-dot" />
              <span className="chat__thinking-dot" />
            </div>
          </div>
        )}
        <div ref={messagesEnd} />
      </div>

      {/* 长按菜单 */}
      {contextMenu && (
        <div className="chat__ctx-overlay" onClick={() => setContextMenu(null)}>
          <div
            className="chat__ctx-menu"
            style={{ left: contextMenu.x - 60, top: contextMenu.y - 80 }}
          >
            <button
              className="chat__ctx-item"
              onClick={() => {
                const msg = messages.find(m => m.id === contextMenu.id);
                if (msg) copyMessage(msg);
              }}
            >
              复制
            </button>
            <button
              className="chat__ctx-item chat__ctx-item--danger"
              onClick={() => deleteMessage(contextMenu.id)}
            >
              删除
            </button>
          </div>
        </div>
      )}

      {/* ===== 图片预览条 ===== */}
      {pendingImage && (
        <div className="chat__image-preview">
          <img src={pendingImage} alt="待发送题目" className="chat__image-thumb" />
          <span className="chat__image-label">待发送题目</span>
          <button className="chat__image-remove" onClick={onClearImage} aria-label="移除图片">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}

      {/* ===== 底部输入栏 ===== */}
      <div className={`chat__bar ${isFocused ? 'chat__bar--focused' : ''}`}>
        {/* 拍照 */}
        <button className="chat__btn" onClick={handleCamera} aria-label="拍照">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
        </button>

        {/* 输入框 */}
        <input
          ref={inputRef}
          className="chat__input"
          type="text"
          placeholder="输入数学问题..."
          value={input}
          onChange={e => setInput(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onKeyDown={e => { if (e.key === 'Enter') send(); }}
          enterKeyHint="send"
        />

        {/* 有内容时显示发送，否则显示图库 */}
        {input.trim() || pendingImage ? (
          <button className="chat__btn chat__btn--send" onClick={send} aria-label="发送">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        ) : (
          <button className="chat__btn" onClick={handleGallery} aria-label="图库">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="M21 15l-5-5L5 21" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

