"""生成包含数学公式的测试 PNG 图片"""
import os
from PIL import Image, ImageDraw, ImageFont

# 创建白底图片 800x350
img = Image.new('RGB', (800, 350), color='white')
draw = ImageDraw.Draw(img)

# 尝试加载字体
font_paths = [
    'C:/Windows/Fonts/arial.ttf',
    'C:/Windows/Fonts/segoeui.ttf',
    'C:/Windows/Fonts/consola.ttf',
]

title_font = None
body_font = None
for fp in font_paths:
    try:
        title_font = ImageFont.truetype(fp, 42)
        body_font = ImageFont.truetype(fp, 28)
        break
    except Exception:
        continue

if title_font is None:
    title_font = ImageFont.load_default()
    body_font = ImageFont.load_default()

# 画标题
draw.text((30, 20), 'Math Problem Set', fill='#666666', font=body_font)
draw.line([(30, 60), (770, 60)], fill='#cccccc', width=2)

# 画数学公式
lines = [
    '1. Find: integral of x^2 dx',
    '2. f(x) = x^2 + 2x + 1, find f-prime(x)',
    '3. Calculate: lim(x tends to 0) sin(x)/x',
    '4. Solve: d/dx (x^3 + 3x^2 - 2x + 5)',
    '5. Evaluate: integral from 0 to pi of sin(x) dx',
]

y = 80
for line in lines:
    draw.text((40, y), line, fill='#1a1a1a', font=body_font)
    y += 45

output_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'test_math.png')
img.save(output_path, 'PNG')
print(f'图片已保存: {output_path}')
print(f'文件大小: {os.path.getsize(output_path)} bytes')
