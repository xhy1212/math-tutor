#!/usr/bin/env bash
# ============================================================================
# MathTutor 端到端测试 — curl 模拟完整用户流程
# 用法: bash scripts/e2e-test.sh [port]
# ============================================================================

set -o pipefail

# ---- 配置 ----
PORT="${1:-5173}"
BASE="http://localhost:${PORT}"
TIMEOUT=120
PASS=0
FAIL=0
WARN=0
RESULTS=""

# 用 Windows 原生路径避免 Git Bash <> Python 路径映射问题
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJ_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
TMPDIR="${PROJ_DIR}/.e2e-tmp"
rm -rf "$TMPDIR" && mkdir -p "$TMPDIR"

# 强制 Python 使用 UTF-8 输出 (Windows 默认 GBK 会导致 emoji/中文 print 崩溃)
export PYTHONIOENCODING=utf-8
export PYTHONUTF8=1

# ---- 颜色 ----
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
CYAN='\033[0;36m'
NC='\033[0m'

log_pass() {
  echo -e "${GREEN}[PASS]${NC} $1"
  RESULTS+="$(printf '%-65s %s\n' "$1" "PASS")"$'\n'
  PASS=$((PASS + 1))
}
log_fail() {
  echo -e "${RED}[FAIL]${NC} $1"
  [ -n "$2" ] && echo -e "       原因: $2"
  RESULTS+="$(printf '%-65s %s\n' "$1" "FAIL")"$'\n'
  FAIL=$((FAIL + 1))
}
log_info() { echo -e "${CYAN}[INFO]${NC} $1"; }
log_warn() {
  echo -e "${YELLOW}[WARN]${NC} $1"
  RESULTS+="$(printf '%-65s %s\n' "$1" "WARN")"$'\n'
  WARN=$((WARN + 1))
}

# ============================================================================
# 工具: 用 Python 写 JSON 到临时文件，curl -d @file 发送
# 原理: Git Bash 命令行传 UTF-8 中文会损坏编码，必须用文件方式
# ============================================================================

# Git Bash /c/Users/... → Windows Python 可读的 C:/Users/...
# curl 和 bash 可以理解 /c/...，只有 Python (Windows原生) 不行
to_win_path() {
  local p="$1"
  if [[ "$p" =~ ^/([a-zA-Z])/ ]]; then
    echo "${BASH_REMATCH[1]}:/${p#/[a-zA-Z]/}"
  else
    echo "$p"
  fi
}

# 用 Python 做 UTF-8 内容匹配 (避免 shell echo|grep 管道损坏中文)
# match_text <text_var> <python_regex> → 0=匹配 1=不匹配
match_text() {
  local text="$1" pattern="$2"
  python -c "
import sys, re
text = sys.argv[1]
pattern = sys.argv[2]
sys.exit(0 if re.search(pattern, text, re.IGNORECASE) else 1)
" "$text" "$pattern" 2>/dev/null
}

# 统计匹配次数
count_matches() {
  local text="$1" pattern="$2"
  python -c "
import sys, re
text = sys.argv[1]
pattern = sys.argv[2]
matches = re.findall(pattern, text)
print(len(matches))
" "$text" "$pattern" 2>/dev/null
}
# 返回: AI 回复的文本内容（stdout），或空
ds_api() {
  local tid="$1" sys="$2" user="$3" max_tok="${4:-1024}"
  local jf="${TMPDIR}/${tid}.json"
  local rf="${TMPDIR}/${tid}_resp.json"
  local wjf; wjf=$(to_win_path "$jf")
  local wrf; wrf=$(to_win_path "$rf")

  python -c "
import json
body = {
    'model': 'deepseek-v4-flash',
    'messages': [
        {'role': 'system', 'content': '''${sys}'''},
        {'role': 'user', 'content': '''${user}'''}
    ],
    'stream': False,
    'temperature': 0.3,
    'max_tokens': ${max_tok}
}
with open(r'${wjf}', 'w', encoding='utf-8') as f:
    json.dump(body, f, ensure_ascii=False)
"

  curl -s --connect-timeout 10 -m "$TIMEOUT" \
    -X POST "${BASE}/api/deepseek/chat/completions" \
    -H "Content-Type: application/json; charset=utf-8" \
    -d "@${jf}" > "$rf" 2>&1

  python -c "
import json
with open(r'${wrf}', 'r', encoding='utf-8') as f:
    data = json.load(f)
content = data.get('choices', [{}])[0].get('message', {}).get('content', '')
if content:
    print(content)
"
}

# get_error <test_id> — 提取 API 错误消息
get_error() {
  local tid="$1"
  local rf="${TMPDIR}/${tid}_resp.json"
  local wrf; wrf=$(to_win_path "$rf")
  python -c "
import json
with open(r'${wrf}', 'r', encoding='utf-8') as f:
    data = json.load(f)
err = data.get('error', {})
if err:
    print(err.get('message', str(err)))
" 2>/dev/null
}

# ============================================================================
echo ""
echo "============================================"
echo "  MathTutor 端到端测试"
echo "  Base URL: $BASE"
echo "  Time: $(date '+%Y-%m-%d %H:%M:%S')"
echo "============================================"
echo ""

# ============================================================================
# 0. 环境准备
# ============================================================================
log_info "检查开发服务器..."
if curl -s -o /dev/null --connect-timeout 5 "${BASE}/" 2>/dev/null; then
  log_pass "开发服务器已运行"
else
  log_fail "开发服务器未运行" "请先执行: npm run dev"
  rm -rf "$TMPDIR"
  exit 1
fi

# ---- API 基础连通性 (纯英文) ----
log_info "检查 DeepSeek API 连通性..."
echo -n '{"model":"deepseek-v4-flash","messages":[{"role":"user","content":"say hi"}],"stream":false,"max_tokens":100}' > "${TMPDIR}/_conn.json"
CONN_RESP=$(curl -s --connect-timeout 10 -m 60 \
  -X POST "${BASE}/api/deepseek/chat/completions" \
  -H "Content-Type: application/json" \
  -d "@${TMPDIR}/_conn.json" 2>&1)

CONN_OK=$(echo "$CONN_RESP" | python -c "import sys,json; d=json.load(sys.stdin); print('ok' if d.get('choices') else 'fail')" 2>/dev/null)
if [ "$CONN_OK" = "ok" ]; then
  log_pass "DeepSeek API 代理连通正常"
else
  ERR=$(echo "$CONN_RESP" | python -c "import sys,json; d=json.load(sys.stdin); print(d.get('error',{}).get('message','parse error'))" 2>/dev/null)
  log_fail "DeepSeek API 代理" "错误: ${ERR}"
fi

# ============================================================================
echo ""
echo "============================================"
echo "  测试 1: TypeScript 编译检查"
echo "============================================"
echo ""

cd "$PROJ_DIR" || exit 1
log_info "运行 npx tsc --noEmit..."
if npx tsc --noEmit 2>&1; then
  log_pass "TypeScript 编译检查通过"
else
  log_fail "TypeScript 编译检查失败" "存在类型错误"
fi

# ============================================================================
echo ""
echo "============================================"
echo "  测试 2: 页面可达性与资源完整性"
echo "============================================"
echo ""

# 首页 HTTP 200
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 10 "${BASE}/")
if [ "$HTTP_CODE" = "200" ]; then
  log_pass "首页 HTTP 200"
else
  log_fail "首页 HTTP 200" "返回 ${HTTP_CODE}"
fi

# HTML 结构
HTML=$(curl -s --connect-timeout 10 "${BASE}/")
if echo "$HTML" | grep -q 'root'; then
  log_pass "首页包含 #root 挂载点"
else
  log_fail "首页包含 #root 挂载点" "未找到 root 元素"
fi
if echo "$HTML" | grep -q 'script'; then
  log_pass "首页包含 React 入口 script"
else
  log_fail "首页包含 React 入口 script" "未找到 script 标签"
fi

# 前端资源可访问
for res in "/@vite/client" "/src/main.tsx"; do
  RES_CODE=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 5 "${BASE}${res}" 2>/dev/null)
  if [ "$RES_CODE" = "200" ] || [ "$RES_CODE" = "304" ]; then
    log_pass "资源可达: ${res}"
  else
    log_fail "资源可达: ${res}" "HTTP ${RES_CODE}"
  fi
done

# ============================================================================
echo ""
echo "============================================"
echo "  测试 3: 引导页 → AI 主动打招呼"
echo "============================================"
echo ""

log_info "场景: 用户首次打开 App，完成引导后进入对话页，AI 主动自我介绍"

T3_TEXT=$(ds_api "t3_intro" \
  "你是一位专业的高等数学学习导师。你的学生是中国大学生，正在通过这个 App 跟你一对一学习。

## 当前任务
你刚刚和这位学生建立了联系。请主动自我介绍，用2-3句话：你是谁、你能怎么帮他学高数、问他今天想学什么。自然一点，不要太啰嗦。" \
  "你好" \
  512)

if [ -n "$T3_TEXT" ]; then
  log_pass "测试3-A: AI 自我介绍 API 调用成功"
  echo -e "  ${CYAN}AI 回复:${NC} $(echo "$T3_TEXT" | head -c 150)..."

  if match_text "$T3_TEXT" '学|导师|帮助|数学|高数|什么|今天|想学|问题|哪里|开始'; then
    log_pass "测试3-B: AI 自我介绍包含引导性提问"
  else
    log_fail "测试3-B: AI 包含引导性提问" "缺少引导词 (AI 回复前60字: $(echo "$T3_TEXT" | head -c 60))"
  fi
else
  log_fail "测试3: AI 自我介绍 API" "错误: $(get_error t3_intro)"
fi

# ============================================================================
echo ""
echo "============================================"
echo "  测试 4: 「我想学定积分」→ AI 引导规划"
echo "============================================"
echo ""

log_info "场景: 用户输入 '我想学定积分'，AI 应追问基础和目标并给出学习大纲"

T4_TEXT=$(ds_api "t4_topic" \
  "你是一位专业的高等数学学习导师。如果学生表达了想学某个知识点，你要先了解：1)他的基础怎样 2)学习目标是什么。然后给出3-5步学习大纲。回复末尾必须附加进度标记：
<!--PROGRESS{\"topic\":\"所学主题\",\"completed\":[],\"current\":\"当前进度\",\"next\":\"下一步\",\"weakPoints\":[]}-->" \
  "我想学定积分" \
  1024)

if [ -n "$T4_TEXT" ]; then
  log_pass "测试4-A: 定积分话题 API 调用成功"
  echo -e "  ${CYAN}AI 回复:${NC} $(echo "$T4_TEXT" | head -c 150)..."

  # 检查是否引导规划
  if match_text "$T4_TEXT" '基础|学过|目标|考试|大一|大二|了解|情况|背景|之前|程度|水平'; then
    log_pass "测试4-B: AI 追问学生基础/目标 (引导规划)"
  else
    log_fail "测试4-B: AI 追问基础/目标" "未检测到规划引导语"
  fi

  # 检查 PROGRESS 标记
  if match_text "$T4_TEXT" 'PROGRESS\{'; then
    log_pass "测试4-C: AI 回复包含 PROGRESS 进度标记"
  else
    log_fail "测试4-C: AI 包含 PROGRESS 标记" "缺少进度存档"
  fi
else
  log_fail "测试4: 定积分话题 API" "错误: $(get_error t4_topic)"
fi

# ============================================================================
echo ""
echo "============================================"
echo "  测试 5: 「用 3 天学完」→ 学习计划 + PROGRESS"
echo "============================================"
echo ""

log_info "场景: 学生告诉 AI 有 3 天时间，AI 应制定按天划分的学习计划并输出 PROGRESS"

T5_TEXT=$(ds_api "t5_plan" \
  "你是一位专业的高等数学学习导师。学生刚才说了想学定积分，现在他告诉你他有3天时间。请帮他制定一个按天（第1天/第2天/第3天）划分的详细学习计划。回复末尾必须附加 PROGRESS 标记。
格式: <!--PROGRESS{\"topic\":\"定积分\",\"completed\":[],\"current\":\"当前\",\"next\":\"下一步\",\"weakPoints\":[]}-->" \
  "用 3 天学完" \
  2048)

if [ -n "$T5_TEXT" ]; then
  log_pass "测试5-A: 学习计划 API 调用成功"
  echo -e "  ${CYAN}AI 回复摘要:${NC} $(echo "$T5_TEXT" | head -c 200)..."

  # 检查按天划分
  DAY_HITS=$(count_matches "$T5_TEXT" '第.{0,3}天|Day\s*[123]|[123]\s*天|第一天|第二天|第三天')
  if [ "${DAY_HITS:-0}" -ge 2 ]; then
    log_pass "测试5-B: AI 回复包含按天划分的计划 (${DAY_HITS} 处)"
  else
    log_fail "测试5-B: AI 包含按天划分" "仅命中 ${DAY_HITS} 处天数引用"
  fi

  # 检查 PROGRESS
  if match_text "$T5_TEXT" 'PROGRESS\{'; then
    log_pass "测试5-C: AI 回复包含 PROGRESS 进度标记"
  else
    log_fail "测试5-C: AI 包含 PROGRESS 标记" "缺少进度存档"
  fi
else
  log_fail "测试5: 学习计划 API" "错误: $(get_error t5_plan)"
fi

# ============================================================================
echo ""
echo "============================================"
echo "  测试 6: 新建对话 (选择知识点模式) → AI 主动规划"
echo "============================================"
echo ""

log_info "场景: 用户点击'+'选'选择知识点'，AI 应主动提3个规划问题"

T6_TEXT=$(ds_api "t6_planning" \
  "你是一位专业的高等数学学习导师。学生选择了「制定学习计划」模式。请主动向他提问：1. 想学什么知识点？2. 目前的基础怎样？3. 想用几天学完？根据他的回答制定每日学习计划，并用 PROGRESS 标记存档。" \
  "我想开始系统学习" \
  1024)

if [ -n "$T6_TEXT" ]; then
  log_pass "测试6-A: 知识点模式 API 调用成功"
  echo -e "  ${CYAN}AI 回复:${NC} $(echo "$T6_TEXT" | head -c 150)..."

  # 检查 3 个规划维度
  Q1=0; Q2=0; Q3=0
  match_text "$T6_TEXT" '想学|知识点|主题|内容|方向' && Q1=1
  match_text "$T6_TEXT" '基础|学过|年级|水平|掌握|程度|之前' && Q2=1
  match_text "$T6_TEXT" '几天|时间|计划|多久|周期|目标|安排' && Q3=1
  HIT=$((Q1 + Q2 + Q3))
  if [ "$HIT" -ge 2 ]; then
    log_pass "测试6-B: AI 主动提问规划 (知识点/基础/天数, 命中 ${HIT}/3)"
  else
    log_fail "测试6-B: AI 主动提问规划" "仅命中 ${HIT}/3 个维度"
  fi
else
  log_fail "测试6: 知识点模式 API" "错误: $(get_error t6_planning)"
fi

# ============================================================================
echo ""
echo "============================================"
echo "  测试 7: 完整多轮对话 (上下文记忆)"
echo "============================================"
echo ""

log_info "场景: 多轮对话，AI 应记住前文讨论过 '不定积分' 和 '不太熟练'"

# 用 Python 直接写多轮对话 JSON (消息列表更复杂)
T7_JSON=$(to_win_path "${TMPDIR}/t7_multi.json")
python -c "
import json
body = {
    'model': 'deepseek-v4-flash',
    'messages': [
        {'role': 'system', 'content': '你是一位专业的高等数学学习导师。用简体中文回复。记住对话历史。回复简洁。'},
        {'role': 'user', 'content': '你好'},
        {'role': 'assistant', 'content': '你好！我是你的高数学习导师。有什么想学的，随时告诉我。'},
        {'role': 'user', 'content': '定积分怎么算？'},
        {'role': 'assistant', 'content': '定积分的计算核心是牛顿-莱布尼茨公式：∫_a^b f(x)dx = F(b) - F(a)。其中 F(x) 是 f(x) 的一个原函数。你之前学过不定积分吗？'},
        {'role': 'user', 'content': '学过一点，但是不太熟练'}
    ],
    'stream': False,
    'temperature': 0.3,
    'max_tokens': 1024
}
with open(r'${T7_JSON}', 'w', encoding='utf-8') as f:
    json.dump(body, f, ensure_ascii=False)
print('OK')
"

T7_RESP=$(curl -s --connect-timeout 10 -m "$TIMEOUT" \
  -X POST "${BASE}/api/deepseek/chat/completions" \
  -H "Content-Type: application/json; charset=utf-8" \
  -d "@${TMPDIR}/t7_multi.json" 2>&1)

T7_TEXT=$(echo "$T7_RESP" | python -c "import sys,json; d=json.load(sys.stdin); c=d.get('choices',[{}])[0].get('message',{}).get('content',''); print(c)" 2>/dev/null)

if [ -n "$T7_TEXT" ]; then
  log_pass "测试7-A: 多轮对话 API 调用成功"
  echo -e "  ${CYAN}AI 回复:${NC} $(echo "$T7_TEXT" | head -c 150)..."

  # 检查上下文延续
  if match_text "$T7_TEXT" '原函数|不定积分|基础|回顾|复习|练|熟练|题|例|牛.*莱|凑微分|公式'; then
    log_pass "测试7-B: AI 基于上下文响应 (延续上一轮话题)"
  else
    log_fail "测试7-B: AI 基于上下文响应" "未检测到上下文延续"
  fi
else
  ERR=$(echo "$T7_RESP" | python -c "import sys,json; d=json.load(sys.stdin); print(d.get('error',{}).get('message',''))" 2>/dev/null)
  log_fail "测试7: 多轮对话 API" "错误: ${ERR:-响应为空}"
fi

# ============================================================================
echo ""
echo "============================================"
echo "  测试 8: 流式 API (SSE) 验证"
echo "============================================"
echo ""

log_info "测试流式 API (stream=true)"

echo -n '{"model":"deepseek-v4-flash","messages":[{"role":"user","content":"say one word"}],"stream":true,"temperature":0.3,"max_tokens":20}' > "${TMPDIR}/t8_stream.json"

T8_RESP=$(curl -s --connect-timeout 10 -m 120 \
  -X POST "${BASE}/api/deepseek/chat/completions" \
  -H "Content-Type: application/json; charset=utf-8" \
  -d "@${TMPDIR}/t8_stream.json" 2>&1)

# 检查 SSE 格式
if echo "$T8_RESP" | grep -q 'data:'; then
  log_pass "测试8-A: 流式 API (SSE) 响应正确"
  CHUNKS=$(echo "$T8_RESP" | grep -c '^data:' 2>/dev/null || echo 0)
  log_info "  收到 ${CHUNKS} 个 SSE chunk"

  if echo "$T8_RESP" | grep -q '\[DONE\]'; then
    log_pass "测试8-B: SSE 流包含 [DONE] 结束标记"
  else
    log_warn "测试8-B: SSE 流缺少 [DONE] (可能被截断)"
  fi
else
  ERR_PREVIEW=$(echo "$T8_RESP" | head -c 100)
  log_fail "测试8: 流式 API (SSE)" "未收到 SSE 格式: ${ERR_PREVIEW}"
fi

# ============================================================================
echo ""
echo "============================================"
echo "  测试 9: 图片 OCR 流程"
echo "============================================"
echo ""

log_info "测试 MiMo OCR API (1x1 像素测试图)"

MOCK_IMG="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

T9_JSON=$(to_win_path "${TMPDIR}/t9_ocr.json")
python -c "
import json
body = {
    'model': 'mimo-v2.5',
    'messages': [
        {'role': 'user', 'content': [
            {'type': 'text', 'text': 'Identify any text or math formulas in the image. Output only the content.'},
            {'type': 'image_url', 'image_url': {'url': '${MOCK_IMG}'}}
        ]}
    ],
    'max_tokens': 256,
    'stream': False
}
with open(r'${T9_JSON}', 'w', encoding='utf-8') as f:
    json.dump(body, f, ensure_ascii=False)
print('OK')
"

T9_RESP=$(curl -s --connect-timeout 10 -m "$TIMEOUT" \
  -X POST "${BASE}/api/mimo/chat/completions" \
  -H "Content-Type: application/json; charset=utf-8" \
  -d "@${TMPDIR}/t9_ocr.json" 2>&1)

T9_TEXT=$(echo "$T9_RESP" | python -c "import sys,json; d=json.load(sys.stdin); c=d.get('choices',[{}])[0].get('message',{}).get('content',''); print(c)" 2>/dev/null)
T9_ERR=$(echo "$T9_RESP" | python -c "import sys,json; d=json.load(sys.stdin); print(d.get('error',{}).get('message',''))" 2>/dev/null)

if [ -n "$T9_ERR" ]; then
  log_warn "测试9: MiMo OCR API 返回业务错误: ${T9_ERR}"
  log_warn "  (MiMo 服务可能不可用或 API Key 失效)"
elif [ -n "$T9_TEXT" ] && [ "$T9_TEXT" != "null" ]; then
  log_pass "测试9-A: MiMo OCR API 调用成功"
  echo -e "  ${CYAN}OCR 结果:${NC} $(echo "$T9_TEXT" | head -c 100)"
else
  log_warn "测试9: MiMo OCR API 响应异常"
fi

# ============================================================================
echo ""
echo "============================================"
echo "  测试 10: 错误处理与边界情况"
echo "============================================"
echo ""

# 10a: 无效 API Key
log_info "测试无效 API Key 的错误处理..."
T10A=$(curl -s --connect-timeout 10 -m 30 \
  -X POST "https://api.deepseek.com/chat/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer invalid_key_test_123" \
  -d '{"model":"deepseek-chat","messages":[{"role":"user","content":"t"}],"stream":false,"max_tokens":5}' 2>&1)

if echo "$T10A" | grep -qiE 'error|unauthorized|invalid|authentication'; then
  log_pass "测试10-A: 无效 API Key 返回认证错误"
else
  log_warn "测试10-A: 无效 Key 响应与预期不同: $(echo "$T10A" | head -c 80)"
fi

# 10b: 空消息列表
log_info "测试空消息列表的错误处理..."
T10B=$(curl -s --connect-timeout 10 -m 30 \
  -X POST "${BASE}/api/deepseek/chat/completions" \
  -H "Content-Type: application/json" \
  -d '{"model":"deepseek-v4-flash","messages":[],"stream":false,"max_tokens":5}' 2>&1)

if echo "$T10B" | grep -qiE 'error|invalid'; then
  log_pass "测试10-B: 空消息列表正确返回错误"
else
  log_warn "测试10-B: 空消息未返回预期错误"
fi

# ============================================================================
echo ""
echo "============================================"
echo "  测试 11: 前端 localStorage / 状态管理逻辑验证"
echo "============================================"
echo ""

log_info "验证各模块的关键 localStorage key 和逻辑"

# 检查关键 key 常量是否在源码中正确定义
check_key() {
  local desc="$1" file="$2" pattern="$3"
  if grep -q "$pattern" "$PROJ_DIR/$file" 2>/dev/null; then
    log_pass "$desc"
  else
    log_fail "$desc" "未在 $file 中找到 $pattern"
  fi
}

check_key "引导状态 localStorage key" "src/App.tsx" 'math_tutor_onboarded'
check_key "对话列表 localStorage key" "src/App.tsx" 'math_tutor_conversations'
check_key "学习进度 localStorage key" "src/services/learning/progress.ts" 'math_tutor_progress'
check_key "知识库 localStorage key" "src/services/storage/knowledgeBase.ts" 'math_tutor_knowledge_base'
check_key "消息持久化 prefix" "src/services/storage/messageStorage.ts" 'math_tutor_msgs_'
check_key "PROGRESS 标记提取逻辑" "src/services/learning/progress.ts" 'extractProgressFromReply'
check_key "构建带进度的 System Prompt" "src/services/ai/prompts.ts" 'buildSystemPromptWithProgress'
check_key "引导页完成回调" "src/App.tsx" 'handleOnboardComplete'
check_key "对话标题自动生成" "src/components/chat/ChatView.tsx" 'onFirstMessage'
check_key "pickTopicMode 状态" "src/App.tsx" 'startWithPlanning'
check_key "对话删除逻辑" "src/App.tsx" 'handleDeleteConversation'

# ============================================================================
echo ""
echo "============================================"
echo "  测试 12: 最终 TypeScript 编译检查"
echo "============================================"
echo ""

cd "$PROJ_DIR" || exit 1
log_info "运行 npx tsc --noEmit..."
if npx tsc --noEmit 2>&1; then
  log_pass "最终 TypeScript 编译检查通过"
else
  log_fail "最终 TypeScript 编译检查失败" "存在类型错误"
fi

# ============================================================================
# 最终报告
# ============================================================================
echo ""
echo "============================================"
echo "          端到端测试报告"
echo "============================================"
echo ""
printf "%-65s %s\n" "测试项" "结果"
echo "----------------------------------------------------------------------"
echo "$RESULTS"
echo "----------------------------------------------------------------------"
TOTAL=$((PASS + FAIL + WARN))
echo ""
echo -e "  总计: ${TOTAL} 项 | ${GREEN}通过: ${PASS}${NC} | ${RED}失败: ${FAIL}${NC} | ${YELLOW}警告: ${WARN}${NC}"

if [ "$FAIL" -eq 0 ]; then
  echo -e "  ${GREEN}结果: 全部通过！${NC}"
  RC=0
else
  echo -e "  ${RED}结果: 存在 ${FAIL} 项失败${NC}"
  RC=1
fi
echo ""

# 清理
rm -rf "$TMPDIR"

exit $RC
