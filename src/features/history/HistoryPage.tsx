import { useState, useEffect } from 'react';
import { loadProgress } from '../../services/learning/progress';
import './HistoryPage.css';

interface HistoryPageProps {
  onBack: () => void;
}

interface Summary {
  topic: string;
  current: string;
  completed: string[];
  weakPoints: string[];
  lastStudyAt: string;
}

export default function HistoryPage({ onBack }: HistoryPageProps) {
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    try {
      const data = loadProgress();
      if (data) {
        setSummary({
          topic: data.topic || '未设定',
          current: data.current || '无',
          completed: data.completed || [],
          weakPoints: data.weakPoints || [],
          lastStudyAt: data.lastStudyAt || '无记录',
        });
      }
    } catch { /* ignore */ }
  }, []);

  return (
    <div className="hp">
      <button className="hp__back" onClick={onBack} aria-label="返回">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <h2 className="hp__title">学习回顾</h2>
      {summary ? (
        <div className="hp__card">
          <div className="hp__row">
            <span className="hp__label">学习主题</span>
            <span className="hp__value">{summary.topic}</span>
          </div>
          <div className="hp__row">
            <span className="hp__label">当前进度</span>
            <span className="hp__value">{summary.current}</span>
          </div>
          <div className="hp__row">
            <span className="hp__label">上次学习</span>
            <span className="hp__value">{summary.lastStudyAt}</span>
          </div>
          {summary.completed.length > 0 && (
            <div className="hp__row">
              <span className="hp__label">已掌握</span>
              <span className="hp__value">{summary.completed.join('、')}</span>
            </div>
          )}
          {summary.weakPoints.length > 0 && (
            <div className="hp__row hp__row--weak">
              <span className="hp__label">待加强</span>
              <span className="hp__value">{summary.weakPoints.join('、')}</span>
            </div>
          )}
        </div>
      ) : (
        <p className="hp__empty">还没有学习记录，去跟 AI 导师聊一聊吧</p>
      )}
    </div>
  );
}
