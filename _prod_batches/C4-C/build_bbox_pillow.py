"""
Pillow-based bbox calculator for C4-C (Python fallback)
"""
import os
import json
from PIL import Image

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MANIFEST_PATH = os.path.join(REPO_ROOT, "customer-home", "shared", "productImageManifest.json")
OUTPUT_PATH = os.path.join(REPO_ROOT, "customer-home", "shared", "productImageBBox.json")
CACHE_DIR = os.path.join(REPO_ROOT, "customer-home", ".cache", "thumbs")

def compute_bbox(image_path):
    with Image.open(image_path) as im:
        im = im.convert("RGBA")
        width, height = im.size
        # Find alpha bounding box
        alpha = im.split()[-1]
        bbox = alpha.getbbox()
        if not bbox:
            return {"x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0, "iw": width, "ih": height}
        min_x, min_y, max_x, max_y = bbox
        bw = max_x - min_x
        bh = max_y - min_y
        return {
            "x": round(min_x / width, 4),
            "y": round(min_y / height, 4),
            "w": round(bw / width, 4),
            "h": round(bh / height, 4),
            "iw": width,
            "ih": height,
        }

if __name__ == "__main__":
    if os.path.exists(OUTPUT_PATH):
        with open(OUTPUT_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        print(f"[Pillow check] Loaded {len(data)} bboxes from {OUTPUT_PATH}")
