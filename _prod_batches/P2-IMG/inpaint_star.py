"""Remove the residual Gemini star (bottom-right) from upscaled photos via cv2 inpaint, then re-crop to 3:4."""
import os, sys, hashlib
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
RAW = r"C:/Users/cs376/안티그래비티/코웨이/partners-recruiting/client/public/brand/raw"
OUT = r"C:/Users/cs376/안티그래비티/코웨이/partners-recruiting/client/public/brand"
def crop_photo(path, out_base):
    im = Image.open(path).convert("RGB"); W, H = im.size; tw, th = 900, 1200
    if W / H > tw / th:
        nw = round(H * tw / th); x0 = (W - nw) // 2; im = im.crop((x0, 0, x0 + nw, H))
    else:
        nh = round(W * th / tw); y0 = (H - nh) // 2; im = im.crop((0, y0, W, y0 + nh))
    for w, suf in ((900, ""), (450, "-1x")):
        im.resize((w, round(w * th / tw)), Image.LANCZOS).save(f"{out_base}{suf}.webp", "WEBP", quality=86, method=6)
    return im.size

def inpaint_star(path, out_path, box=320, radius_pad=34, fixed=None):
    img = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR)
    H, W = img.shape[:2]
    if fixed:
        mask = np.zeros((H, W), np.uint8); cv2.circle(mask, (fixed[0], fixed[1]), fixed[2], 255, -1)
        res = cv2.inpaint(img, mask, 15, cv2.INPAINT_NS); cv2.imencode(".png", res)[1].tofile(out_path); print(os.path.basename(path), "fixed mask", fixed); return
    roi = img[H - box:H, W - box:W]
    gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY).astype(np.float32)
    # the star is a smooth blob differing from a heavily blurred background
    bg = cv2.GaussianBlur(gray, (0, 0), 25)
    diff = np.maximum(bg - gray, 0)  # dark residual star only
    thr = max(25.0, float(np.percentile(diff, 99.0)))
    m = (diff > thr).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(m)
    if n <= 1:
        print("no star found", path); cv2.imencode(".png", img)[1].tofile(out_path); return
    # largest component nearest the corner
    best = max(range(1, n), key=lambda i: stats[i, cv2.CC_STAT_AREA])
    x, y, w, h = stats[best, :4]
    cx, cy, r = x + w / 2, y + h / 2, max(w, h) / 2 + radius_pad
    mask = np.zeros((H, W), np.uint8)
    cv2.circle(mask, (int(W - box + cx), int(H - box + cy)), int(r), 255, -1)
    res = cv2.inpaint(img, mask, 15, cv2.INPAINT_NS)
    cv2.imencode(".png", res)[1].tofile(out_path)
    print(os.path.basename(path), "star at", (int(W - box + cx), int(H - box + cy)), "r", int(r))

jobs = [
    ("Woman_looking_at_smartphone_2K_202609072056_clean.png", "hero-card-photo-partner"),
    ("Colleagues_looking_at_tablet_2K_202609072055_clean.png", "hero-card-photo-benefit", (1682, 2284, 105)),
]
for src, base, *extra in jobs:
    fixed = os.path.join(RAW, base + "_nostar.png")
    inpaint_star(os.path.join(RAW, src), fixed, fixed=(extra[0] if extra else None))
    print(base, crop_photo(fixed, os.path.join(OUT, base)))
for f in sorted(os.listdir(OUT)):
    if f.startswith("hero-card"):
        p = os.path.join(OUT, f); print(f, os.path.getsize(p), hashlib.sha256(open(p, "rb").read()).hexdigest()[:12])
