from PIL import Image
import os

src = r"C:\Users\xhy\Documents\xwechat_files\wxid_43msi49229lc29_e201\temp\RWTemp\2026-05\4f8a0495e8319001a5e5e4a169317c49\855ff7f27bffff97a38537b0ee3eb005.jpg"

img = Image.open(src).convert('RGBA')

# 裁剪为正方形（取中心，稍微裁掉边缘 5%）
w, h = img.size
s = int(min(w, h) * 0.95)
left = (w - s) // 2
top = (h - s) // 2
img = img.crop((left, top, left + s, top + s))

sizes = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
base = os.path.join(os.path.dirname(__file__), 'app', 'src', 'main', 'res')

for density, size in sizes.items():
    resized = img.resize((size, size), Image.LANCZOS)
    dpi_dir = os.path.join(base, f'mipmap-{density}')
    os.makedirs(dpi_dir, exist_ok=True)
    resized.save(os.path.join(dpi_dir, 'ic_launcher.png'))
    resized.save(os.path.join(dpi_dir, 'ic_launcher_round.png'))

print('OK')
