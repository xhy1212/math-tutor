"""用 MiMo OCR 结果构建 DeepSeek 请求，写入文件并调用"""
import json

# MiMo OCR 识别结果
ocr_result = r"""Math Problem Set
1. Find: integral of $x^2 dx$
2. $f(x) = x^2 + 2x + 1$, find $f'(x)$
3. Calculate: $\lim_{x \to 0} \frac{\sin(x)}{x}$
4. Solve: $\frac{d}{dx} (x^3 + 3x^2 - 2x + 5)$
5. Evaluate: integral from $0$ to $\pi$ of $\sin(x) dx$"""

user_message = r"请帮我解答以下题目：\n\n" + ocr_result + "\n\n请逐步解答每一道题，给出最终答案。"

payload = {
    "model": "deepseek-v4-flash",
    "messages": [
        {
            "role": "system",
            "content": "你是一位专业的高等数学学习导师。请简洁清晰地解答数学题目，数学公式使用 LaTeX 格式（行内 $...$ 或块级 $$...$$）。"
        },
        {
            "role": "user",
            "content": user_message
        }
    ],
    "stream": False,
    "temperature": 0.3,
    "max_tokens": 4096
}

with open("deepseek_request.json", "w", encoding="utf-8") as f:
    json.dump(payload, f, ensure_ascii=False)
print(f"DeepSeek 请求 JSON 已生成，大小约 {len(json.dumps(payload, ensure_ascii=False))} 字符")
