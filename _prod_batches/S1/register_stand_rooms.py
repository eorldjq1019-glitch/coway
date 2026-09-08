"""스탠드 정수기 배경 2종을 방 배경 목록에 등록한다."""
import hashlib
import io
import json
import os

from PIL import Image

ROOT = r"C:/Users/cs376/안티그래비티/코웨이/customer-home"
ROOMS = os.path.join(ROOT, "client", "public", "assets", "rooms")
MANIFEST = os.path.join(ROOMS, "rooms.manifest.json")

ENTRIES = {
    "studio-purifier-stand": "사장님 제공 원본(원룸 주방 빈 공간) — 워터마크 제거 후 변환",
    "apt84-purifier-stand": "사장님 제공 원본(84평 다이닝 빈 공간) — 워터마크 제거 후 변환",
}


def main() -> None:
    data = json.loads(open(MANIFEST, encoding="utf-8-sig").read())
    for slug, note in ENTRIES.items():
        path = os.path.join(ROOMS, f"{slug}.webp")
        raw = open(path, "rb").read()
        with Image.open(io.BytesIO(raw)) as im:
            size = [im.width, im.height]
        data[slug] = {
            "src": f"사장님 제공/{slug}.jpeg",
            "size": size,
            "sha256": hashlib.sha256(raw).hexdigest()[:12],
            "styleNote": note,
        }
        print(slug, size, data[slug]["sha256"])
    with io.open(MANIFEST, "w", encoding="utf-8") as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print("총 키:", len(data))


if __name__ == "__main__":
    main()
