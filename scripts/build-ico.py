"""把应用主图标转换为 Windows 快捷方式可用的多尺寸 .ico。"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
src = ROOT / "public" / "icons" / "icon-512.png"
dst = ROOT / "public" / "icons" / "app-icon.ico"
img = Image.open(src).convert("RGBA")
img.save(dst, format="ICO", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print(f"ICO generated: {dst} ({dst.stat().st_size} bytes)")
