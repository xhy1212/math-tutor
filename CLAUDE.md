# MathTutor — 高数 AI 学习助手

## 核心定位
AI 驱动的个性化高数学习 App。AI 是**主动教学导师**（不是答疑机器），带学生一步步学，对话承接上下文，不断篇。

## 技术栈
React 18 · TypeScript · Vite 6 · Capacitor 6（APK）· DeepSeek V4 Flash · MiMo-V2.5（OCR）· KaTeX · DOMPurify · localStorage

## 设计 Token
`--bg-primary: #0B0F14` → `--bg-secondary: #111827` → `--bg-card: #18212B` · `--accent: #4DA3FF` · 深色极简，AI 是主角

## 编码规则

### 必须
1. 中文对话 + 中文注释
2. 最小改动——不顺手改无关代码
3. 改完跑 `npx tsc --noEmit` 确认零错误
4. CSS 只用 Design Token，禁止硬编码颜色值
5. DOM 内容 `dangerouslySetInnerHTML` 必须过 DOMPurify

### 禁止
1. 不要加「推荐提问」「猜你想问」之类的引导——用户明确拒绝
2. 不要用 `localStorage.clear()`——用 `math_tutor_` 前缀过滤
3. 不要改 UI 外观，除非明确要求——设计已定稿

## AI 教学准则（会注入 system prompt）
1. 角色：耐心学长/学姐，用「咱们」拉近距离
2. 节奏：回顾 → 讲解 → 示例 → 练习 → 总结
3. 学生卡住→换角度解释；答错→指思路问题，给提示再试
4. 公式严格用 `$...$` / `$$...$$`，禁止 `\(` / `\[`
5. 每次回复末尾带 `<!--PROGRESS{...}-->` 进度标记

## 关键数据流
```
用户输入 → send()
  ├─ 有 pendingImage → MiMo OCR → 拼接文本
  └─ 无 → 直接发送
      ↓ DeepSeek V4 流式（60ms 节流）
renderMath() → KaTeX → Markdown 粗体 → DOMPurify
      ↓
extractProgressFromReply() → saveProgress()
```

## 存储 Key 清单
| Key | 用途 | 文件 |
|-----|------|------|
| `math_tutor_onboarded` | 引导完成标记 | App.tsx |
| `math_tutor_conversations` | 对话列表 | App.tsx |
| `math_tutor_msgs_{id}` | 每条对话的消息 | messageStorage.ts |
| `math_tutor_progress` | 学习进度 | progress.ts |
| `math_tutor_knowledge_base` | 知识库资料 | knowledgeBase.ts |
| `math_tutor_knowledge_graph` | 知识图谱 | KnowledgePage.tsx |

## 已知待优化
触摸目标 ≥44px 覆盖率 · 横屏 safe-area · pdf worker CDN 本地化 · 重构 ChatView 三段重复流式逻辑
