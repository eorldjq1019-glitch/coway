"""Green-screen keying + crop + webp for wallet/card, and 3:4 crops for hero photos."""
import hashlib, os
import numpy as np
from PIL import Image

RAW = r"C:/Users/cs376/안티그래비티/코웨이/partners-recruiting/client/public/brand/raw"
OUT = r"C:/Users/cs376/안티그래비티/코웨이/partners-recruiting/client/public/brand"

def key_green(path, out_base, pad=24):
    im = Image.open(path).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # greenness: how much G exceeds the larger of R,B
    dom = g - np.maximum(r, b)
    alpha = np.clip(1.0 - (dom - 20) / 60.0, 0, 1)  # dom>=80 -> 0, dom<=20 -> 1
    # despill: cap G to max(R,B) where partially green
    spill = np.maximum(r, b)
    g2 = np.where(alpha < 1.0, np.minimum(g, spill), g)
    rgb = np.stack([r, g2, b], axis=-1)
    rgba = np.concatenate([rgb, (alpha * 255)[..., None]], axis=-1).astype(np.uint8)
    img = Image.fromarray(rgba, "RGBA")
    # crop to alpha bbox + pad
    ys, xs = np.where(alpha > 0.5)
    x0, x1, y0, y1 = max(xs.min() - pad, 0), min(xs.max() + pad, img.width), max(ys.min() - pad, 0), min(ys.max() + pad, img.height)
    img = img.crop((x0, y0, x1, y1))
    img.save(out_base + ".png", optimize=True)
    for w, suf in ((1280, ""), (640, "-1x")):
        h = round(img.height * w / img.width)
        img.resize((w, h), Image.LANCZOS).save(f"{out_base}{suf}.webp", "WEBP", quality=90, method=6)
    return img.size

def crop_photo(path, out_base):
    im = Image.open(path).convert("RGB")
    W, H = im.size
    tw, th = 900, 1200
    if W / H > tw / th:
        nw = round(H * tw / th); x0 = (W - nw) // 2; im = im.crop((x0, 0, x0 + nw, H))
    else:
        nh = round(W * th / tw); y0 = (H - nh) // 2; im = im.crop((0, y0, W, y0 + nh))
    for w, suf in ((900, ""), (450, "-1x")):
        im.resize((w, round(w * th / tw)), Image.LANCZOS).save(f"{out_base}{suf}.webp", "WEBP", quality=86, method=6)
    return im.size

jobs = [
    ("Orange_leather_wallet_product_photo_2K_202609072055_clean.png", "wallet-front", key_green),
    ("Card_product_render_2K_202609072055_clean.png", "wallet-slot-card", key_green),
    ("Woman_looking_at_smartphone_2K_202609072056_clean.png", "hero-card-photo-partner", crop_photo),
    ("Colleagues_looking_at_tablet_2K_202609072055_clean.png", "hero-card-photo-benefit", crop_photo),
]
for src, base, fn in jobs:
    size = fn(os.path.join(RAW, src), os.path.join(OUT, base))
    print(base, size)
for f in sorted(os.listdir(OUT)):
    p = os.path.join(OUT, f)
    if os.path.isfile(p) and (f.startswith("wallet") or f.startswith("hero-card")):
        print(f, os.path.getsize(p), hashlib.sha256(open(p, "rb").read()).hexdigest()[:12])
