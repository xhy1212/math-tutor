"""MathTutor 应用图标生成器 v4
方形全屏图标——无圆形裁剪，填满整个画布，避免系统加白色背景
"""
import os
import shutil
from PIL import Image, ImageDraw

# 设计 Token
BG = (11, 15, 20)           # #0B0F14（深色背景，与 App 主题一致）
WHITE = (255, 255, 255)     # 白色积分符号
SVG_VB = 64                  # SVG viewBox 尺寸

BASE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(BASE, "app", "src", "main", "res")

SIZES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

# 三次贝塞尔曲线段：(p0, p1, p2, p3) — 积分符号形状
PATH_SEGMENTS = [
    ((28, 12), (20, 20), (16, 30), (16, 40)),
    ((16, 40), (16, 46), (20, 52), (28, 52)),
    ((28, 52), (32, 52), (36, 48), (36, 44)),
    ((36, 44), (36, 40), (34, 38), (32, 38)),
    ((32, 38), (30, 38), (28, 40), (28, 42)),
]

# 装饰圆点：(x, y, r, alpha) — 散布在不同位置
DECOR_DOTS = [
    (44, 44, 2.0,   0.60),
    (48, 38, 1.5,   0.40),
    (46, 50, 1.0,   0.30),
    (42, 35, 1.0,   0.25),
    (12, 18, 1.8,   0.50),
    (52, 20, 1.3,   0.35),
    (10, 50, 1.6,   0.45),
    (38, 12, 1.2,   0.30),
]


def cubic_bezier_point(p0, p1, p2, p3, t):
    """计算三次贝塞尔曲线上 t 位置的坐标"""
    u = 1 - t
    x = u**3 * p0[0] + 3 * u**2 * t * p1[0] + 3 * u * t**2 * p2[0] + t**3 * p3[0]
    y = u**3 * p0[1] + 3 * u**2 * t * p1[1] + 3 * u * t**2 * p2[1] + t**3 * p3[1]
    return (x, y)


def draw_path(draw, scale, ox, oy):
    """绘制白色积分符号主路径——用重叠小圆模拟 stroke"""
    stroke_w = 2.2 * scale
    if stroke_w < 1.6:
        stroke_w = 1.6

    for p0, p1, p2, p3 in PATH_SEGMENTS:
        n = max(30, int(60 * scale))
        for i in range(n):
            t = i / (n - 1)
            x, y = cubic_bezier_point(p0, p1, p2, p3, t)
            px = ox + x * scale
            py = oy + y * scale
            r = stroke_w / 2
            draw.ellipse([px - r, py - r, px + r, py + r], fill=WHITE)


def draw_decor_dots(draw, scale, ox, oy):
    """绘制装饰圆点"""
    for dx, dy, dr, alpha in DECOR_DOTS:
        x = ox + dx * scale
        y = oy + dy * scale
        r = dr * scale
        if r < 0.5:
            r = 0.5
        color = WHITE + (int(255 * alpha),)
        draw.ellipse([x - r, y - r, x + r, y + r], fill=color)


def create_icon(size, output_dir):
    """生成单个尺寸的方形全屏图标"""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # 关键修复：背景填满整个矩形画布（不是只画圆形）
    draw.rectangle([0, 0, size, size], fill=BG)

    # 积分路径 + 圆点居中缩放
    scale = size / SVG_VB
    ox = (size - SVG_VB * scale) / 2
    oy = (size - SVG_VB * scale) / 2

    draw_path(draw, scale, ox, oy)
    draw_decor_dots(draw, scale, ox, oy)

    # 不再应用圆形蒙版——图标保持方形全屏

    # 保存
    png_path = os.path.join(output_dir, "ic_launcher.png")
    img.save(png_path, "PNG")
    print(f"  {os.path.basename(output_dir):16s} {size:3d}x{size:<3d}  OK")


def main():
    print("=" * 50)
    print("MathTutor 应用图标生成器 v4（方形全屏）")
    print(f"  背景: #0B0F14    符号: #FFFFFF")
    print("=" * 50)

    for dir_name, size in SIZES.items():
        output_dir = os.path.join(RES, dir_name)
        os.makedirs(output_dir, exist_ok=True)
        create_icon(size, output_dir)
        # ic_launcher 和 ic_launcher_round 使用相同方形图标
        shutil.copy(
            os.path.join(output_dir, "ic_launcher.png"),
            os.path.join(output_dir, "ic_launcher_round.png"),
        )

    print()
    print("全部完成！共生成 5 个尺寸 x 2 种 = 10 个图标文件。")


if __name__ == "__main__":
    main()
