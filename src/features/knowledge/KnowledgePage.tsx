import { useState, useEffect, useCallback } from 'react';
import { streamChat } from '../../services/ai/deepseek';
import { loadKnowledgeBase } from '../../services/storage/knowledgeBase';
import { loadProgress } from '../../services/learning/progress';
import './KnowledgePage.css';

interface KnowledgePageProps {
  onBack: () => void;
}

interface TopicNode {
  name: string;
  mastery: number;
  children?: TopicNode[];
}

const GRAPH_KEY = 'math_tutor_knowledge_graph';

function loadGraph(): TopicNode[] {
  try {
    const raw = localStorage.getItem(GRAPH_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveGraph(nodes: TopicNode[]) {
  localStorage.setItem(GRAPH_KEY, JSON.stringify(nodes));
}

export default function KnowledgePage({ onBack }: KnowledgePageProps) {
  const [graph, setGraph] = useState<TopicNode[]>(loadGraph);
  const [rebuilding, setRebuilding] = useState(false);
  const [status, setStatus] = useState('');

  // 重建知识图谱
  const rebuild = useCallback(async () => {
    const entries = loadKnowledgeBase();
    if (entries.length === 0) {
      setStatus('请先在个人中心上传教材资料');
      setTimeout(() => setStatus(''), 3000);
      return;
    }

    setRebuilding(true);
    setStatus('AI 正在分析教材，提取知识图谱...');

    const context = entries.map(e =>
      `[${e.name}]\n${e.content.slice(0, 3000)}`
    ).join('\n\n');

    const prompt = `以下是高等数学教材内容。请从中提取完整的知识图谱，输出 JSON 数组格式。

每个节点包含：
- name: 知识点名称（如"极限与连续"）
- mastery: 0（初始掌握度）
- children: 子知识点数组（可选，如["数列极限","函数极限","无穷小量"]）

要求：
1. 按教材的章节结构组织层级
2. 输出纯 JSON 数组，不要 Markdown 代码块，不要解释
3. 覆盖教材中所有主要知识点

教材内容：
${context}`;

    try {
      let full = '';
      for await (const token of streamChat([
        { role: 'user', content: prompt },
      ])) {
        full += token;
      }
      // 提取 JSON 数组
      const match = full.match(/\[[\s\S]*\]/);
      if (match) {
        const nodes = JSON.parse(match[0]);
        saveGraph(nodes);
        setGraph(nodes);
        setStatus(`知识图谱已生成：${countNodes(nodes)} 个知识点`);
      } else {
        setStatus('AI 返回格式异常，请重试');
      }
    } catch (err) {
      setStatus(`生成失败：${(err as Error).message}`);
    } finally {
      setRebuilding(false);
    }
  }, []);

  // 从学习进度更新掌握度
  useEffect(() => {
    try {
      const progress = loadProgress();
      if (!progress || graph.length === 0) return;
      const completed = new Set(progress.completed || []);
      const weak = new Set(progress.weakPoints || []);

      const updateMastery = (nodes: TopicNode[]): TopicNode[] => nodes.map(n => ({
        ...n,
        mastery: completed.has(n.name) ? 90 : weak.has(n.name) ? 25 : n.mastery,
        children: n.children ? updateMastery(n.children) : undefined,
      }));
      setGraph(updateMastery(graph));
    } catch { /* ignore */ }
  }, [graph.length]);

  return (
    <div className="kp">
      <button className="kp__back" onClick={onBack} aria-label="返回">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <div className="kp__header">
        <h2 className="kp__title">知识图谱</h2>
        <p className="kp__sub">
          {graph.length > 0
            ? `共 ${countNodes(graph)} 个知识点，由 AI 从教材中提取`
            : '上传教材后在个人中心点击重建'}
        </p>
      </div>

      {status && <div className="kp__status">{status}</div>}

      {graph.length === 0 ? (
        <div className="kp__empty">
          <p>还没有知识图谱</p>
          <p>在个人中心上传高数教材（PDF/图片），然后点击下方按钮让 AI 自动提取知识结构</p>
          <button className="kp__rebuild-btn" onClick={rebuild} disabled={rebuilding}>
            {rebuilding ? 'AI 分析中...' : '从教材重建知识图谱'}
          </button>
        </div>
      ) : (
        <div className="kp__grid">
          {graph.map(t => (
            <TopicRow key={t.name} node={t} depth={0} />
          ))}
          <button className="kp__rebuild-link" onClick={rebuild} disabled={rebuilding}>
            {rebuilding ? '重建中...' : '从教材重新生成'}
          </button>
        </div>
      )}
    </div>
  );
}

function TopicRow({ node, depth }: { node: TopicNode; depth: number }) {
  const color = node.mastery > 60 ? 'var(--success)' : node.mastery > 20 ? 'var(--accent)' : undefined;
  return (
    <>
      <div className="kp__topic" style={{ paddingLeft: 14 + depth * 16 }}>
        <div className="kp__topic-bar">
          <div className="kp__topic-fill" style={{ width: `${node.mastery}%`, background: color }} />
        </div>
        <span className="kp__topic-name">{node.name}</span>
        <span className="kp__topic-pct" style={color ? { color } : undefined}>{node.mastery}%</span>
      </div>
      {node.children?.map(child => (
        <TopicRow key={child.name} node={child} depth={depth + 1} />
      ))}
    </>
  );
}

function countNodes(nodes: TopicNode[]): number {
  return nodes.reduce((sum, n) => sum + 1 + (n.children ? countNodes(n.children) : 0), 0);
}
