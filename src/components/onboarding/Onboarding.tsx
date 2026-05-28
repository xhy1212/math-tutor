import { useState, useRef, useCallback, useEffect } from 'react';
import './Onboarding.css';

// ============================================================
// Onboarding — 启动 + 引导页
// ============================================================

type Phase = 'splash' | 'onboarding';

const PAGES = [
  {
    title: '拍下题目',
    subtitle: 'AI 即时解答',
    desc: '相机对准任何高数题目\n深度推理模型分步骤讲解',
  },
  {
    title: '知识图谱',
    subtitle: '精准追踪',
    desc: '每个知识点掌握程度一目了然\n薄弱环节自动标记提醒',
  },
  {
    title: '专属记忆',
    subtitle: '越用越懂你',
    desc: '学习记录永久保存\n遗忘曲线智能规划复习节奏',
  },
];

const SWIPE_THRESHOLD = 50;

interface OnboardingProps {
  onComplete: () => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [phase, setPhase] = useState<Phase>('splash');
  const [page, setPage] = useState(0);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartX = useRef(0);

  // Splash → Onboarding 自动过渡
  useEffect(() => {
    const timer = setTimeout(() => setPhase('onboarding'), 2500);
    return () => clearTimeout(timer);
  }, []);

  // 触摸手势
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (phase !== 'onboarding') return;
    touchStartX.current = e.touches[0].clientX;
    setIsDragging(true);
  }, [phase]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging) return;
    const delta = e.touches[0].clientX - touchStartX.current;
    // 边界限制
    const clamped = page === 0 ? Math.min(0, delta) : page === PAGES.length - 1 ? Math.max(0, delta) : delta;
    setSwipeOffset(clamped);
  }, [isDragging, page]);

  const resetSwipe = useCallback(() => {
    setIsDragging(false);
    setSwipeOffset(0);
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (Math.abs(swipeOffset) > SWIPE_THRESHOLD) {
      if (swipeOffset < 0 && page < PAGES.length - 1) {
        setPage(p => p + 1);
      } else if (swipeOffset > 0 && page > 0) {
        setPage(p => p - 1);
      }
    }
    resetSwipe();
  }, [swipeOffset, page, resetSwipe]);

  const handleTouchCancel = useCallback(() => {
    resetSwipe();
  }, [resetSwipe]);

  return (
    <div className="onboarding-root">
      {/* ========== Splash ========== */}
      <div className={`splash ${phase === 'onboarding' ? 'splash--hidden' : ''}`}>
        <div className="splash__mark">
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <path
              d="M28 12C20 20 16 30 16 40C16 46 20 52 28 52C32 52 36 48 36 44C36 40 34 38 32 38C30 38 28 40 28 42"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="44" cy="44" r="2" fill="var(--accent)" opacity="0.6" />
            <circle cx="48" cy="38" r="1.5" fill="var(--accent)" opacity="0.4" />
            <circle cx="46" cy="50" r="1" fill="var(--accent)" opacity="0.3" />
            <circle cx="42" cy="35" r="1" fill="var(--accent)" opacity="0.25" />
          </svg>
        </div>
        <p className="splash__name">MathTutor</p>
      </div>

      {/* ========== Onboarding 容器 ========== */}
      <div className={`onboarding ${phase === 'onboarding' ? 'onboarding--visible' : ''}`}>
        {/* 页面滑动轨道 */}
        <div
          className="onboarding__track"
          style={{
            transform: `translateX(calc(-${page * 100}% + ${swipeOffset}px))`,
            transition: isDragging ? 'none' : 'transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
        >
          {PAGES.map((p, i) => (
            <div className="onboarding__page" key={i}>
              {/* 视觉插画区 */}
              <div className="onboarding__visual">
                {i === 0 && <ScanVisual active={page === 0} />}
                {i === 1 && <GraphVisual active={page === 1} />}
                {i === 2 && <MemoryVisual active={page === 2} />}
              </div>

              {/* 文案区 */}
              <div className="onboarding__text">
                <h2 className="onboarding__title">{p.title}</h2>
                <p className="onboarding__subtitle">{p.subtitle}</p>
                <p className="onboarding__desc">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* 底部导航区 */}
        <div className="onboarding__footer">
          {/* 圆点指示器 */}
          <div className="onboarding__dots">
            {PAGES.map((_, i) => (
              <button
                key={i}
                className={`onboarding__dot ${i === page ? 'onboarding__dot--active' : ''}`}
                onClick={() => setPage(i)}
                aria-label={`第 ${i + 1} 页`}
              />
            ))}
          </div>

          {/* 操作按钮 */}
          <div className="onboarding__actions">
            {page < PAGES.length - 1 ? (
              <button className="onboarding__skip" onClick={() => setPage(PAGES.length - 1)}>
                跳过
              </button>
            ) : (
              <button className="onboarding__cta" onClick={onComplete}>
                开始学习
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 页面 1 视觉 — 扫描取景框 + 公式
// ============================================================
function ScanVisual({ active }: { active: boolean }) {
  return (
    <div className={`scan-visual ${active ? 'scan-visual--active' : ''}`}>
      <div className="scan-visual__frame">
        <div className="scan-visual__formula">
          <span className="scan-visual__integral">&#x222B;</span>
          <span className="scan-visual__expr">e</span>
          <span className="scan-visual__sup">-x&#178;</span>
          <span className="scan-visual__expr">dx</span>
        </div>
        <div className="scan-visual__line" />
        <div className="scan-visual__corner scan-visual__corner--tl" />
        <div className="scan-visual__corner scan-visual__corner--tr" />
        <div className="scan-visual__corner scan-visual__corner--bl" />
        <div className="scan-visual__corner scan-visual__corner--br" />
      </div>
      <div className="scan-visual__hint">
        <span className="scan-visual__dot" />
        轻触拍照
      </div>
    </div>
  );
}

// ============================================================
// 页面 2 视觉 — 知识图谱节点网络
// ============================================================
function GraphVisual({ active }: { active: boolean }) {
  return (
    <div className={`graph-visual ${active ? 'graph-visual--active' : ''}`}>
      <svg viewBox="0 0 220 200" className="graph-visual__svg">
        {/* 连接线 */}
        <line x1="110" y1="30" x2="50" y2="70" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        <line x1="110" y1="30" x2="170" y2="70" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        <line x1="50" y1="70" x2="30" y2="120" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="50" y1="70" x2="80" y2="120" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
        <line x1="170" y1="70" x2="150" y2="110" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        <line x1="170" y1="70" x2="190" y2="110" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="80" y1="120" x2="110" y2="160" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
        <line x1="150" y1="110" x2="110" y2="160" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

        {/* 节点 */}
        <circle cx="110" cy="30" r="7" fill="var(--accent)" opacity="0.9" className="graph-visual__node--core" />
        <circle cx="50" cy="70" r="5" fill="var(--accent)" opacity="0.5" />
        <circle cx="170" cy="70" r="5" fill="var(--accent)" opacity="0.4" />
        <circle cx="30" cy="120" r="4" fill="var(--text-secondary)" opacity="0.3" />
        <circle cx="80" cy="120" r="4" fill="var(--accent)" opacity="0.6" />
        <circle cx="150" cy="110" r="4" fill="var(--accent)" opacity="0.5" />
        <circle cx="190" cy="110" r="3" fill="var(--text-secondary)" opacity="0.25" />
        <circle cx="110" cy="160" r="5" fill="var(--accent)" opacity="0.7" />
      </svg>
    </div>
  );
}

// ============================================================
// 页面 3 视觉 — 记忆核心 + 环绕粒子
// ============================================================
function MemoryVisual({ active }: { active: boolean }) {
  return (
    <div className={`memory-visual ${active ? 'memory-visual--active' : ''}`}>
      <div className="memory-visual__core">
        <div className="memory-visual__inner" />
      </div>
      {/* 轨道 */}
      <div className="memory-visual__orbit memory-visual__orbit--1">
        <div className="memory-visual__particle" />
      </div>
      <div className="memory-visual__orbit memory-visual__orbit--2">
        <div className="memory-visual__particle" />
      </div>
      <div className="memory-visual__orbit memory-visual__orbit--3">
        <div className="memory-visual__particle" />
      </div>
      {/* 背景微光点 */}
      <div className="memory-visual__spark memory-visual__spark--1" />
      <div className="memory-visual__spark memory-visual__spark--2" />
      <div className="memory-visual__spark memory-visual__spark--3" />
      <div className="memory-visual__spark memory-visual__spark--4" />
    </div>
  );
}
