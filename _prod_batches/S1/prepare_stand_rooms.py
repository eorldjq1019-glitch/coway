"""스탠드 정수기 배경 2종 준비.

사장님이 만들어 주신 원본에서 우하단 워터마크(별 모양)를 지우고,
기존 방 배경과 같은 규격(webp 고해상/저해상 2벌)으로 변환한다.
"""
import os
import shutil

import cv2
import numpy as np
from PIL import Image

SRC_DIR = r"C:/Users/cs376/OneDrive/바탕 화면/새 폴더"
OUT_DIR = r"C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/rooms"
WORK_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rooms_work")
os.makedirs(WORK_DIR, exist_ok=True)

JOBS = [
    ("Empty_room_interior_photo_2K_202609082305.jpeg", "studio-purifier-stand"),
    ("Apartment_dining_space_interior_…_2K_202609082308.jpeg", "apt84-purifier-stand"),
]

# 기존 방 배경 규격에 맞춘다.
FULL_WIDTH = 1200
SMALL_WIDTH = 600
QUALITY = 82


def remove_watermark(path: str) -> np.ndarray:
    """우하단 별 워터마크를 주변 픽셀로 메운다."""
    data = np.fromfile(path, dtype=np.uint8)
    img = cv2.imdecode(data, cv2.IMREAD_COLOR)
    if img is None:
        raise RuntimeError(f"이미지를 읽지 못했습니다: {path}")
    h, w = img.shape[:2]
    # 워터마크는 우하단 모서리에 있다. 넉넉히 잡아 지운다.
    mask = np.zeros((h, w), dtype=np.uint8)
    x0, y0 = int(w * 0.90), int(h * 0.92)
    mask[y0:h, x0:w] = 255
    return cv2.inpaint(img, mask, 5, cv2.INPAINT_TELEA)


def save_variants(img_bgr: np.ndarray, slug: str) -> None:
    rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    pil = Image.fromarray(rgb)
    for width, suffix in ((FULL_WIDTH, ""), (SMALL_WIDTH, "-1x")):
        ratio = width / pil.width
        resized = pil.resize((width, round(pil.height * ratio)), Image.LANCZOS)
        out = os.path.join(OUT_DIR, f"{slug}{suffix}.webp")
        resized.save(out, format="WEBP", quality=QUALITY, method=6)
        print(f"saved {out} ({resized.width}x{resized.height}, {os.path.getsize(out)} bytes)")


def main() -> None:
    for filename, slug in JOBS:
        src = os.path.join(SRC_DIR, filename)
        if not os.path.exists(src):
            # 파일명에 특수문자가 있으면 폴더에서 비슷한 이름을 찾는다.
            candidates = [f for f in os.listdir(SRC_DIR) if f.split("_")[0] == filename.split("_")[0]]
            if not candidates:
                raise FileNotFoundError(src)
            src = os.path.join(SRC_DIR, candidates[0])
        shutil.copy2(src, os.path.join(WORK_DIR, f"{slug}-original{os.path.splitext(src)[1]}"))
        cleaned = remove_watermark(src)
        cv2.imwrite(os.path.join(WORK_DIR, f"{slug}-cleaned.png"), cleaned)
        save_variants(cleaned, slug)


if __name__ == "__main__":
    main()
