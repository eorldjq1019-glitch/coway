"""Copy the empty-room backgrounds (사장님 제작, 제품/<주거형>/<NN_카테고리>/배경.jpg) into customer-home assets as webp."""
import os, hashlib, json
from PIL import Image
SRC = r"C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이/제품"
OUT = r"C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/rooms"
HOUSING = {"원룸": "studio", "투룸": "tworoom", "다가구": "apt84"}
CAT = {"01": "purifier", "01b": "purifier-stand", "02": "air", "03": "bidet", "04": "softener", "05": "mattress",
       "06": "style", "07": "induction", "08": "massage", "09": "dehumidifier", "10": "aircon", "11": "food-waste",
       "12": "humidifier", "13": "bed-frame", "14": "massage-bed", "15": "onebody"}
os.makedirs(OUT, exist_ok=True)
manifest = {}
for h, hs in HOUSING.items():
    for d in sorted(os.listdir(os.path.join(SRC, h))):
        p = os.path.join(SRC, h, d, "배경.jpg")
        if not os.path.exists(p): continue
        key = d.split("_")[0]
        slug = CAT.get(key)
        if not slug: print("skip", h, d); continue
        im = Image.open(p).convert("RGB")
        name = f"{hs}-{slug}"
        for w, suf in ((768, ""), (384, "-1x")):
            im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(os.path.join(OUT, f"{name}{suf}.webp"), "WEBP", quality=84, method=6)
        sha = hashlib.sha256(open(os.path.join(OUT, f"{name}.webp"), "rb").read()).hexdigest()[:12]
        manifest[name] = {"src": f"{h}/{d}/배경.jpg", "size": list(im.size), "sha256": sha}
        print(name, im.size, sha)
json.dump(manifest, open(os.path.join(OUT, "rooms.manifest.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("total", len(manifest))
