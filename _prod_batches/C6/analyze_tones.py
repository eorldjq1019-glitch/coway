import json
import os
import sys
import numpy as np
from PIL import Image

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

ROOMS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "customer-home", "client", "public", "assets", "rooms"))
MANIFEST_PATH = os.path.join(ROOMS_DIR, "rooms.manifest.json")

def main():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    stats = []
    # Threshold for render vs photo:
    # Based on PLAN: studio-bidet & studio-softener are master-render (replaced by Claude).
    # For others, sat_mean >= 0.20 indicates 3D render color palette, while < 0.20 indicates muted/photo tone.
    for key, info in manifest.items():
        img_path = os.path.join(ROOMS_DIR, f"{key}.webp")
        if not os.path.exists(img_path):
            img_path = os.path.join(ROOMS_DIR, f"{key}-1x.webp")
        if not os.path.exists(img_path):
            print(f"Missing {img_path}")
            continue

        im = Image.open(img_path).convert("HSV")
        arr = np.array(im, dtype=np.float32)
        sat = arr[:, :, 1] / 255.0  # 0~1
        val = arr[:, :, 2] / 255.0  # 0~1

        sat_mean = float(np.mean(sat))
        val_std = float(np.std(val))
        val_mean = float(np.mean(val))

        # Check existing styleNote
        existing = info.get("styleNote")
        if existing == "master-render":
            style_note = "master-render"
        else:
            if sat_mean >= 0.20:
                style_note = "render"
            else:
                style_note = "photo"

        info["styleNote"] = style_note
        stats.append({
            "key": key,
            "src": info.get("src", ""),
            "sat_mean": sat_mean,
            "val_std": val_std,
            "val_mean": val_mean,
            "styleNote": style_note,
        })

    # Save manifest with updated styleNotes
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=1, ensure_ascii=False)
        f.write("\n")

    print(f"✅ Updated {MANIFEST_PATH} with styleNotes for {len(stats)} rooms.")
    
    # Generate markdown table
    md_lines = [
        "| 방 키 (Key) | 채도 평균 (Sat Mean) | 밝기 표준편차 (Val Std) | 판정 (styleNote) | 비고 |",
        "|---|---|---|---|---|",
    ]
    for s in stats:
        note = s["styleNote"]
        extra = "클로드 커밋 마스터 렌더" if note == "master-render" else ("3D 렌더 (채도 ≥ 0.20)" if note == "render" else "실사/뮤트 톤 (채도 < 0.20)")
        md_lines.append(f"| `{s['key']}` | {s['sat_mean']:.4f} | {s['val_std']:.4f} | `{note}` | {extra} |")

    table_md = "\n".join(md_lines)
    with open(os.path.join(os.path.dirname(__file__), "tone_table.md"), "w", encoding="utf-8") as f:
        f.write(table_md)

    print("\n--- Tone Table Generated ---")
    print(table_md)

if __name__ == "__main__":
    main()
