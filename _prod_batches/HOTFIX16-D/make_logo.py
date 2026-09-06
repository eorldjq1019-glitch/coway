from PIL import Image
import os, hashlib
src = r"C:/Users/cs376/안티그래비티/코웨이/customer-home/제품/브랜드/coway-logo-circle.webp"
out = r"C:/Users/cs376/안티그래비티/코웨이/partners-recruiting/client/public/brand"
os.makedirs(out, exist_ok=True)
im = Image.open(src).convert("RGBA")
# square canvas (495x504 -> 504x504 centered)
s = max(im.size)
canvas = Image.new("RGBA", (s, s), (0, 0, 0, 0))
canvas.paste(im, ((s - im.width) // 2, (s - im.height) // 2), im)
for size in (32, 64, 128):
    r = canvas.resize((size, size), Image.LANCZOS)
    p = os.path.join(out, f"coway-logo-circle-{size}.webp")
    r.save(p, "WEBP", quality=92, method=6)
    print(p, os.path.getsize(p), hashlib.sha256(open(p, "rb").read()).hexdigest()[:12])
