#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
C7: 실사 뷰 16종 앵커 전량, 확대 화질(선래스터), 라인업 시트 잘림, 마우스 드래그 스와이프
검증 게이트 스크립트 (vite preview + Playwright Chromium)
"""

import asyncio
import io
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request
from PIL import Image, ImageDraw, ImageFont
from playwright.async_api import async_playwright

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
        sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)
    except Exception:
        pass

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CUSTOMER_HOME = os.path.join(REPO_ROOT, "customer-home")
C7_DIR = os.path.dirname(os.path.abspath(__file__))
SHOTS_DIR = os.path.join(C7_DIR, "shots")
CONTACT_PATH = os.path.join(C7_DIR, "contact_375.png")

PORT = 4217

# Load BBox data
BBOX_PATH = os.path.join(CUSTOMER_HOME, "shared", "productImageBBox.json")
with open(BBOX_PATH, "r", encoding="utf-8") as f:
    BBOX_DATA = json.load(f)

def get_bbox(key_or_url):
    clean = key_or_url.replace("https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/", "")
    clean_full = clean.replace(".thumb.webp", ".full.webp")
    if clean_full in BBOX_DATA:
        return BBOX_DATA[clean_full]
    base = clean_full.split("/")[-1]
    for k, v in BBOX_DATA.items():
        if k.endswith(base) or base.endswith(k.split("/")[-1]):
            return v
    return {"x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0, "iw": 320, "ih": 320}

WEBP_CACHE = {}

def get_product_webp(url, size=1600):
    bbox = get_bbox(url)
    key = f"{size}_{bbox['x']}_{bbox['y']}_{bbox['w']}_{bbox['h']}"
    if key in WEBP_CACHE:
        return WEBP_CACHE[key]
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)
    x0 = int(bbox["x"] * size)
    y0 = int(bbox["y"] * size)
    x1 = int((bbox["x"] + bbox["w"]) * size)
    y1 = int((bbox["y"] + bbox["h"]) * size)
    radius = max(8, int(size * 0.025))
    width = max(2, int(size * 0.005))
    draw.rounded_rectangle([x0, y0, x1, y1], radius=radius, fill=(40, 120, 200, 230), outline=(20, 60, 120, 255), width=width)
    buf = io.BytesIO()
    im.save(buf, format="WEBP")
    data = buf.getvalue()
    WEBP_CACHE[key] = data
    return data

buf_thumb = io.BytesIO()
im_thumb = Image.new("RGBA", (320, 320), (0, 0, 0, 0))
draw_thumb = ImageDraw.Draw(im_thumb)
draw_thumb.rounded_rectangle([60, 40, 260, 280], radius=16, fill=(40, 120, 200, 230), outline=(20, 60, 120, 255), width=2)
im_thumb.save(buf_thumb, format="WEBP")
THUMB_WEBP_BYTES = buf_thumb.getvalue()

import re
ANCHORS_FILE = os.path.join(CUSTOMER_HOME, "client", "src", "components", "home", "1an", "roomAnchors.ts")
with open(ANCHORS_FILE, "r", encoding="utf-8") as f:
    anchors_content = f.read()

ANCHORS_DICT = {}
for m in re.finditer(r'"([a-z0-9\-]+)":\s*\{\s*bottomY:\s*(\d+),\s*centerX:\s*(\d+),\s*widthPct:\s*(\d+)\s*\}', anchors_content):
    ANCHORS_DICT[m.group(1)] = {
        "bottomY": int(m.group(2)),
        "centerX": int(m.group(3)),
        "widthPct": int(m.group(4)),
    }

# 8 accessible categories in UI lineup dock
CATEGORIES = [
    {"slug": "purifier", "label": "정수기", "name": "아이콘 정수기 2", "cat": "정수기", "model": "CHP-5700R", "path": "products/purifier/p-cff6d970/CHP-5700R_c-11e4ce"},
    {"slug": "air", "label": "공기청정기", "name": "싱글S (45㎡)", "cat": "공기청정기", "model": "AP-1522C", "path": "products/air/p-d2da38b9/AP-1522C_c-f0960a"},
    {"slug": "bidet", "label": "비데", "name": "룰루 더블케어 비데", "cat": "비데", "model": "BAS51-A", "path": "products/bidet/p-325e1e48/BAS51-A_ssl"},
    {"slug": "mattress", "label": "매트리스", "name": "BEREX 하이브리드 매트리스", "cat": "매트리스", "model": "CMK-SE01", "path": "products/mattress/p-e82d78c0/CMK-SE01_c-7f1d8c"},
    {"slug": "induction", "label": "인덕션", "name": "S 인덕션", "cat": "전기레인지", "model": "CUP-30KS", "path": "products/induction/p-6af21452/CUP-30KS_c-6f4029"},
    {"slug": "softener", "label": "연수기", "name": "스킨플러스 연수기", "cat": "연수기", "model": "BB17-A", "path": "products/softener/p-d1693ca2/BB17-A_gr"},
    {"slug": "style", "label": "의류청정", "name": "사계절 의류청정기", "cat": "의류관리기", "model": "FAD-01S", "path": "products/style/p-e2f10fa3/FAD-01S_c-e7b28b"},
    {"slug": "massage", "label": "안마의자", "name": "BEREX 안마의자", "cat": "안마의자", "model": "MC-B03", "path": "products/massage/p-a4ebf1f6/MC-B03_br"},
]

STAND_PURIFIER = {
    "slug": "purifier-stand",
    "label": "정수기",
    "name": "아이스 스탠드 1.0",
    "cat": "정수기",
    "model": "CHPI-620L-STAND",
    "path": "products/purifier/p-c6c13fee/CHPI-620L_WHITEV2_c-11e4ce",
    "subtype": "스탠드형",
}

# 3 housings: tworoom-style excluded -> 8 + 7 + 8 = 23 combinations
HOUSINGS = [
    {"id": "studio", "label": "원룸 25㎡", "idx": 0, "slugs": ["purifier", "air", "bidet", "mattress", "induction", "softener", "style", "massage"]},
    {"id": "tworoom", "label": "투룸 50㎡", "idx": 1, "slugs": ["purifier", "air", "bidet", "mattress", "induction", "softener", "massage"]},
    {"id": "apt84", "label": "아파트 84㎡", "idx": 2, "slugs": ["purifier", "air", "bidet", "mattress", "induction", "softener", "style", "massage"]},
]

CAT_BY_SLUG = {c["slug"]: c for c in CATEGORIES}

MOCK_PRODUCTS = []
for c in CATEGORIES:
    full_url = f"https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/{c['path']}.full.webp"
    thumb_url = f"https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/{c['path']}.thumb.webp"
    MOCK_PRODUCTS.append({
        "id": c["slug"],
        "name": c["name"],
        "category": c["cat"],
        "sceneId": "kitchen" if c["slug"] in ["purifier", "induction"] else "bathroom" if c["slug"] in ["bidet", "softener"] else "bedroom" if c["slug"] in ["mattress", "style"] else "living",
        "model": c["model"],
        "image": full_url,
        "monthlyFee": 31900,
        "positions": {"desktop": {"left": 50, "top": 50}, "tablet": {"left": 50, "top": 50}, "mobile": {"left": 50, "top": 50}},
        "specs": ["대표모델"],
        "variants": [{
            "id": f"v-{c['slug']}",
            "colorName": "기본",
            "imageUrl": full_url,
            "thumbUrl": thumb_url,
            "modelCode": c["model"],
            "isDefault": True,
        }],
    })

# Add stand purifier to mock products for lineup sheet selection
stand_full_url = f"https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/{STAND_PURIFIER['path']}.full.webp"
stand_thumb_url = f"https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/{STAND_PURIFIER['path']}.thumb.webp"
MOCK_PRODUCTS.append({
    "id": "p3",
    "name": "아이스 스탠드 1.0",
    "category": "정수기",
    "subtype": "스탠드형",
    "sceneId": "kitchen",
    "model": "CHPI-620L-STAND",
    "image": stand_full_url,
    "monthlyFee": 39900,
    "positions": {"desktop": {"left": 50, "top": 50}, "tablet": {"left": 50, "top": 50}, "mobile": {"left": 50, "top": 50}},
    "specs": ["스탠드형 대용량"],
    "variants": [{
        "id": "v-purifier-stand",
        "colorName": "화이트",
        "imageUrl": stand_full_url,
        "thumbUrl": stand_thumb_url,
        "modelCode": "CHPI-620L-STAND",
        "isDefault": True,
    }],
})

def wait_for_server(url, timeout=15):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=1) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False

def make_contact_sheet(shot_paths, out_path):
    cols = 5
    rows = (len(shot_paths) + cols - 1) // cols
    cell_w, cell_h = 188, 406
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (24, 24, 28))
    draw = ImageDraw.Draw(sheet)

    for idx, (lbl, p) in enumerate(shot_paths):
        c = idx % cols
        r = idx // cols
        x0 = c * cell_w
        y0 = r * cell_h
        if os.path.exists(p):
            try:
                with Image.open(p) as shot:
                    thumb = shot.resize((cell_w, cell_h), Image.Resampling.LANCZOS)
                    sheet.paste(thumb, (x0, y0))
            except Exception as e:
                print(f"Warn: failed to open shot {p}: {e}")
        draw.rectangle([x0, y0, x0 + cell_w - 1, y0 + 22], fill=(0, 0, 0, 190))
        draw.text((x0 + 4, y0 + 3), lbl, fill=(255, 255, 255))
        draw.rectangle([x0, y0, x0 + cell_w - 1, y0 + cell_h - 1], outline=(60, 60, 70), width=1)

    sheet.save(out_path, format="PNG")
    print(f"✅ Contact sheet saved: {out_path} ({sheet.width}x{sheet.height}, 5 cols x {rows} rows)")

async def run():
    print("=" * 80)
    print("🎯 [C7 2차] 실사 앵커 23조합 x 2뷰포트, 확대 화질(선래스터), 시트, 제스처 전수 검증")
    print("=" * 80)

    # Clean shots dir
    if os.path.exists(SHOTS_DIR):
        shutil.rmtree(SHOTS_DIR)
    os.makedirs(SHOTS_DIR, exist_ok=True)

    srv = subprocess.Popen(
        f"npx.cmd vite preview --port {PORT} --strictPort",
        cwd=CUSTOMER_HOME,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        shell=True,
    )

    url = f"http://localhost:{PORT}/"
    if not wait_for_server(url):
        print(f"❌ Vite preview server failed to start on {url}")
        try:
            srv.kill()
        except Exception:
            pass
        sys.exit(1)

    print(f"✅ Vite preview server running on {url}\n")

    table_rows = []
    shot_list = []
    console_errors = []
    gates_passed = {"a": True, "b": True, "c": True, "d": True, "e": True}
    quality_metrics = {}

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", headless=True)

            async def handle_trpc(route, request):
                req_url = request.url
                is_batch = "batch=1" in req_url
                path = req_url.split("?")[0].split("/api/trpc/")[-1]
                procedures = path.split(",")
                res_list = []
                for proc in procedures:
                    if "products.published" in proc or "products.sceneOrders" in proc:
                        val = MOCK_PRODUCTS
                    else:
                        val = []
                    res_list.append({"result": {"data": {"json": val}}})
                body = json.dumps(res_list if is_batch else res_list[0])
                await route.fulfill(status=200, content_type="application/json", body=body)

            async def handle_img(route, request):
                u = request.url
                if "/assets/rooms/" in u:
                    await route.continue_()
                elif ".full.webp" in u:
                    await route.fulfill(status=200, content_type="image/webp", body=get_product_webp(u, 1600))
                elif ".thumb.webp" in u:
                    await route.fulfill(status=200, content_type="image/webp", body=get_product_webp(u, 320))
                elif ".webp" in u:
                    await route.fulfill(status=200, content_type="image/webp", body=THUMB_WEBP_BYTES)
                else:
                    await route.continue_()

            viewports = [
                {"name": "375x812", "w": 375, "h": 812, "is_mobile": True, "has_touch": True},
                {"name": "711x897", "w": 711, "h": 897, "is_mobile": False, "has_touch": False},
            ]

            for vp in viewports:
                vp_name = vp["name"]
                print(f"\n==================== VIEWPORT: {vp_name} ====================")

                for h_info in HOUSINGS:
                    h_id = h_info["id"]
                    h_idx = h_info["idx"]
                    slugs = h_info["slugs"]

                    ctx = await browser.new_context(
                        viewport={"width": vp["w"], "height": vp["h"]},
                        is_mobile=vp["is_mobile"],
                        has_touch=vp["has_touch"],
                        device_scale_factor=2 if vp["is_mobile"] else 1,
                    )
                    page = await ctx.new_page()
                    page.on("console", lambda msg: console_errors.append(f"[{vp_name}][{h_id}] {msg.text}") if msg.type == "error" else None)
                    page.on("pageerror", lambda err: console_errors.append(f"[{vp_name}][{h_id}] {str(err)}"))

                    await page.route("**/api/trpc/**", handle_trpc)
                    await page.route("**/*.webp*", handle_img)

                    await page.goto(url, wait_until="networkidle")
                    await page.wait_for_timeout(300)

                    # Select housing card
                    cards = page.locator(".housing-plan-card")
                    if await cards.count() > h_idx:
                        await cards.nth(h_idx).click()
                    await page.wait_for_timeout(300)

                    # Switch to realscene if in floorplan
                    if await page.locator("[data-testid='realscene-stage']").count() == 0:
                        toggle = page.locator(".view-toggle-btn").first
                        if await toggle.count() > 0:
                            await toggle.click()
                        await page.wait_for_selector("[data-testid='realscene-stage']", timeout=7000)
                    await page.wait_for_timeout(200)

                    # Iterate through the accessible slugs for this housing
                    for slug in slugs:
                        c_meta = CAT_BY_SLUG[slug]
                        korean_label = c_meta["label"]

                        # Select appliance natively by clicking the dock item button
                        dock_btn = page.locator(".dock-item-btn").filter(has_text=korean_label).first
                        await dock_btn.scroll_into_view_if_needed()
                        await dock_btn.click(force=True)
                        await page.wait_for_timeout(250)

                        # Measure stage & img rects
                        meas = await page.evaluate("""() => {
                            const stage = document.querySelector('[data-testid="realscene-stage"]');
                            const img = document.querySelector('.realscene-product-img.mobile-scene-bg-img');
                            const bottomCard = document.querySelector('.slim-floating-capsule-bar');
                            if (!stage || !img) return null;
                            const s = stage.getBoundingClientRect();
                            const i = img.getBoundingClientRect();
                            const b = bottomCard ? bottomCard.getBoundingClientRect() : null;
                            return {
                                stage: { left: s.left, top: s.top, right: s.right, bottom: s.bottom, width: s.width, height: s.height },
                                img: { left: i.left, top: i.top, right: i.right, bottom: i.bottom, width: i.width, height: i.height, src: img.src },
                                bottomCard: b ? { top: b.top } : null
                            };
                        }""")

                        if not meas:
                            print(f"❌ Could not find stage or product image for {vp_name} / {h_id} / {slug}")
                            gates_passed["a"] = False
                            continue

                        s_box = meas["stage"]
                        i_box = meas["img"]

                        anchor = ANCHORS_DICT.get(f"{h_id}-{slug}", {"bottomY": 84, "centerX": 50, "widthPct": 24})
                        path_full = f"{c_meta['path']}.full.webp"
                        bbox = get_bbox(path_full)

                        # Convert element rect to product content area via bbox
                        content_left = i_box["left"] + bbox["x"] * i_box["width"]
                        content_w = bbox["w"] * i_box["width"]
                        content_bottom = i_box["top"] + (bbox["y"] + bbox["h"]) * i_box["height"]

                        # Metrics for Gate (a)
                        target_ratio = anchor["widthPct"] / 100.0
                        actual_ratio = content_w / s_box["width"]
                        # ratio within ±15% of anchor widthPct/100
                        ratio_ok = abs(actual_ratio - target_ratio) <= (target_ratio * 0.1501)
                        left_ok = content_left >= s_box["left"] - 2.0
                        right_ok = (content_left + content_w) <= s_box["right"] + 2.0
                        bottom_pct = ((content_bottom - s_box["top"]) / s_box["height"]) * 100.0
                        bottom_ok = 34.9 <= bottom_pct <= 95.1

                        item_passed = ratio_ok and left_ok and right_ok and bottom_ok
                        if not item_passed:
                            gates_passed["a"] = False
                            print(f"⚠️ [FAIL (a)] {vp_name} {h_id} {slug}: actual_ratio={actual_ratio:.3f}(target={target_ratio:.3f}, ok={ratio_ok}), left={content_left:.1f}>={s_box['left']-2:.1f}({left_ok}), right={content_left+content_w:.1f}<={s_box['right']+2:.1f}({right_ok}), bottom_pct={bottom_pct:.1f}%({bottom_ok})")

                        table_rows.append({
                            "vp": vp_name,
                            "housing": h_id,
                            "slug": slug,
                            "content_w": round(content_w, 1),
                            "stage_w": round(s_box["width"], 1),
                            "target_ratio": round(target_ratio, 3),
                            "actual_ratio": round(actual_ratio, 3),
                            "content_left": round(content_left, 1),
                            "content_right": round(content_left + content_w, 1),
                            "bottom_pct": round(bottom_pct, 1),
                            "pass": item_passed,
                        })

                        # Capture screenshot for 375x812 mobile
                        if vp_name == "375x812":
                            shot_file = os.path.join(SHOTS_DIR, f"{h_id}-{slug}.png")
                            await page.locator("[data-testid='realscene-stage']").screenshot(path=shot_file)
                            shot_list.append((f"{h_id}-{slug}", shot_file))

                    # Gate (b): 84a stand purifier bottom < bottom card top - 4
                    if h_id == "apt84" and vp_name == "375x812":
                        print(">> Checking Gate (b) 84a stand purifier...")
                        # 1. Select purifier from bottom bar
                        p_btn = page.locator(".dock-item-btn").filter(has_text="정수기").first
                        await p_btn.scroll_into_view_if_needed()
                        await p_btn.click(force=True)
                        await page.wait_for_timeout(200)

                        # 2. Open lineup sheet
                        open_btn = page.locator(".capsule-models-btn").first
                        await open_btn.click(force=True)
                        await page.wait_for_selector(".mobile-model-sheet-container", timeout=5000)
                        await page.wait_for_timeout(250)

                        # 3. Select stand purifier model
                        stand_card = page.locator(".mobile-model-sheet-container button").filter(has_text="스탠드").first
                        await stand_card.click(force=True)
                        await page.wait_for_timeout(200)

                        apply_btn = page.locator(".sheet-apply-showroom-btn").first
                        if await apply_btn.count() > 0:
                            await apply_btn.click(force=True)
                        await page.wait_for_timeout(400)

                        # Measure stand purifier clearance
                        stand_meas = await page.evaluate("""() => {
                            const stage = document.querySelector('[data-testid="realscene-stage"]');
                            const img = document.querySelector('.realscene-product-img.mobile-scene-bg-img');
                            const bottomCard = document.querySelector('.slim-floating-capsule-bar');
                            if (!stage || !img || !bottomCard) return null;
                            const s = stage.getBoundingClientRect();
                            const i = img.getBoundingClientRect();
                            const b = bottomCard.getBoundingClientRect();
                            return {
                                stage: { top: s.top, height: s.height },
                                img: { top: i.top, height: i.height, width: i.width, left: i.left, src: img.src },
                                bottomCard: { top: b.top }
                            };
                        }""")

                        if not stand_meas:
                            gates_passed["b"] = False
                            print("❌ [FAIL (b)] Failed to measure stand purifier on apt84")
                        else:
                            s_bbox = get_bbox(stand_meas["img"]["src"])
                            print(f"DEBUG Gate (b): stand_meas={stand_meas}, s_bbox={s_bbox}")
                            s_content_bottom = stand_meas["img"]["top"] + (s_bbox["y"] + s_bbox["h"]) * stand_meas["img"]["height"]
                            card_top = stand_meas["bottomCard"]["top"]
                            clearance = card_top - s_content_bottom
                            b_ok = clearance >= 3.9
                            if not b_ok:
                                gates_passed["b"] = False
                                print(f"❌ [FAIL (b)] apt84 stand purifier clearance {clearance:.1f}px < 4px (contentBottom={s_content_bottom:.1f}, cardTop={card_top:.1f})")
                            else:
                                print(f"✅ [PASS (b)] apt84 stand purifier clearance: {clearance:.1f}px (>= 4px, contentBottom={s_content_bottom:.1f} < cardTop={card_top:.1f})")

                    # Gate (c): Lineup sheet: overflow-x-auto height >= 100, first card img naturalWidth > 0
                    if h_id == "studio" and vp_name == "375x812":
                        print(">> Checking Gate (c) Lineup sheet row and image...")
                        open_btn = page.locator(".capsule-models-btn").first
                        await open_btn.click(force=True)
                        await page.wait_for_selector(".mobile-model-sheet-container", timeout=5000)
                        await page.wait_for_timeout(300)

                        sheet_meas = await page.evaluate("""() => {
                            const container = document.querySelector('.mobile-model-sheet-container');
                            const row = container ? container.querySelector('.overflow-x-auto') : null;
                            if (!row) return null;
                            const img = row.querySelector('img');
                            const rr = row.getBoundingClientRect();
                            return {
                                rowHeight: rr.height,
                                imgNaturalWidth: img ? img.naturalWidth : 0
                            };
                        }""")

                        if not sheet_meas or sheet_meas["rowHeight"] < 99.5 or sheet_meas["imgNaturalWidth"] == 0:
                            gates_passed["c"] = False
                            print(f"❌ [FAIL (c)] Sheet measurements failed: {sheet_meas}")
                        else:
                            print(f"✅ [PASS (c)] Sheet rowHeight={sheet_meas['rowHeight']:.1f}px (>= 100), first card naturalWidth={sheet_meas['imgNaturalWidth']} (> 0)")

                        # Close sheet
                        await page.keyboard.press("Escape")
                        await page.wait_for_timeout(200)

                    # Gate (d): 711 mouse drag up (0, -120) -> opens sheet; drag right (+120, 0) -> category change
                    if h_id == "studio" and vp_name == "711x897":
                        print(">> Checking Gate (d) Desktop mouse drag gestures...")
                        stage_pt = await page.evaluate("""() => {
                            const s = document.querySelector('[data-testid="realscene-stage"]');
                            if (!s) return null;
                            const r = s.getBoundingClientRect();
                            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
                        }""")

                        # Drag Up (0, -120) -> opens sheet
                        await page.mouse.move(stage_pt["x"], stage_pt["y"])
                        await page.mouse.down()
                        await page.mouse.move(stage_pt["x"], stage_pt["y"] - 120, steps=8)
                        await page.mouse.up()
                        await page.wait_for_timeout(350)

                        sheet_open = await page.locator(".mobile-model-sheet-container").is_visible()
                        if not sheet_open:
                            gates_passed["d"] = False
                            print("❌ [FAIL (d)] Mouse drag up (0, -120) did not open model sheet")
                        else:
                            print("✅ [PASS (d)] Mouse drag up (0, -120) opened model sheet")

                        # Close sheet
                        await page.keyboard.press("Escape")
                        await page.wait_for_timeout(300)

                        # Drag Right (+120, 0) -> changes category
                        cat_before = await page.evaluate("() => document.querySelector('.capsule-name')?.textContent || ''")
                        await page.mouse.move(stage_pt["x"], stage_pt["y"])
                        await page.mouse.down()
                        await page.mouse.move(stage_pt["x"] + 120, stage_pt["y"], steps=8)
                        await page.mouse.up()
                        await page.wait_for_timeout(400)
                        cat_after = await page.evaluate("() => document.querySelector('.capsule-name')?.textContent || ''")

                        if cat_before == cat_after:
                            gates_passed["d"] = False
                            print(f"❌ [FAIL (d)] Mouse drag right (+120, 0) did not change category (before={cat_before}, after={cat_after})")
                        else:
                            print(f"✅ [PASS (d)] Mouse drag right (+120, 0) changed category: '{cat_before}' -> '{cat_after}'")

                    await ctx.close()

            # Gate (e): 화질 검증 (375 DPR3에서 원룸 비데 진입 -> 휠로 3배 확대 후 400ms 대기 -> transform scale <= 1.01, getBoundingClientRect().width / style.width == 0.99~1.01)
            print("\n==================== GATE (e): 화질 및 선래스터/재래스터 검증 ====================")
            ctx_e = await browser.new_context(
                viewport={"width": 375, "height": 812},
                is_mobile=True,
                has_touch=True,
                device_scale_factor=3,
            )
            page_e = await ctx_e.new_page()
            page_e.on("console", lambda msg: console_errors.append(f"[Gate-E] {msg.text}") if msg.type == "error" else None)
            page_e.on("pageerror", lambda err: console_errors.append(f"[Gate-E] {str(err)}"))

            await page_e.route("**/api/trpc/**", handle_trpc)
            await page_e.route("**/*.webp*", handle_img)

            await page_e.goto(url, wait_until="networkidle")
            await page_e.wait_for_timeout(300)

            # Studio housing
            cards = page_e.locator(".housing-plan-card")
            if await cards.count() > 0:
                await cards.nth(0).click()
            await page_e.wait_for_timeout(300)

            # Switch to realscene
            if await page_e.locator("[data-testid='realscene-stage']").count() == 0:
                toggle = page_e.locator(".view-toggle-btn").first
                if await toggle.count() > 0:
                    await toggle.click()
                await page_e.wait_for_selector("[data-testid='realscene-stage']", timeout=7000)
            await page_e.wait_for_timeout(200)

            # Select bidet
            bidet_btn = page_e.locator(".dock-item-btn").filter(has_text="비데").first
            await bidet_btn.scroll_into_view_if_needed()
            await bidet_btn.click(force=True)
            await page_e.wait_for_timeout(300)

            # Screenshot before zoom
            shot_before = os.path.join(SHOTS_DIR, "e_before_zoom.png")
            await page_e.locator("[data-testid='realscene-stage']").screenshot(path=shot_before)
            print(f"📸 Saved before-zoom shot: {shot_before}")

            # Send wheel events to zoom 3x
            stage_box = await page_e.locator("[data-testid='realscene-stage']").bounding_box()
            cx = stage_box["x"] + stage_box["width"] / 2
            cy = stage_box["y"] + stage_box["height"] / 2
            await page_e.mouse.move(cx, cy)
            for _ in range(25):
                await page_e.mouse.wheel(0, -120)
                await page_e.wait_for_timeout(20)

            # Wait 400ms for commit debounce (200ms) to settle
            await page_e.wait_for_timeout(400)

            # Screenshot after zoom
            shot_after = os.path.join(SHOTS_DIR, "e_after_zoom.png")
            await page_e.locator("[data-testid='realscene-stage']").screenshot(path=shot_after)
            print(f"📸 Saved after-zoom shot: {shot_after}")

            # Evaluate zoom raster metrics
            e_meas = await page_e.evaluate(r"""() => {
                const img = document.querySelector('.realscene-product-img.mobile-scene-bg-img');
                const wrapper = img ? img.closest('.realscene-zoom-wrapper') : null;
                if (!img || !wrapper) return null;
                const imgT = window.getComputedStyle(img).transform;
                const wrapT = window.getComputedStyle(wrapper).transform;

                function parseScale(t) {
                    if (!t || t === 'none') return 1.0;
                    const m = t.match(/matrix\(([^)]+)\)/);
                    if (m) {
                        const p = m[1].split(',').map(s => parseFloat(s.trim()));
                        return Math.sqrt(p[0]*p[0] + p[1]*p[1]);
                    }
                    return 1.0;
                }

                const imgScale = parseScale(imgT);
                const wrapScale = parseScale(wrapT);
                const rect = img.getBoundingClientRect();
                const styleW = parseFloat(img.style.width) || 1;
                const ratio = rect.width / styleW;

                return {
                    imgTransform: imgT,
                    wrapTransform: wrapT,
                    imgScale: Math.round(imgScale * 1000) / 1000,
                    wrapScale: Math.round(wrapScale * 1000) / 1000,
                    rectWidth: Math.round(rect.width * 10) / 10,
                    styleWidth: Math.round(styleW * 10) / 10,
                    ratio: Math.round(ratio * 1000) / 1000,
                };
            }""")

            if not e_meas:
                gates_passed["e"] = False
                print("❌ [FAIL (e)] Failed to measure elements for Gate (e)")
            else:
                quality_metrics = e_meas
                img_scale_ok = e_meas["imgScale"] <= 1.01
                wrap_scale_ok = e_meas["wrapScale"] <= 1.01
                ratio_ok = 0.99 <= e_meas["ratio"] <= 1.01
                e_pass = img_scale_ok and wrap_scale_ok and ratio_ok
                if not e_pass:
                    gates_passed["e"] = False
                    print(f"❌ [FAIL (e)] Quality raster metrics failed: imgScale={e_meas['imgScale']} (<= 1.01: {img_scale_ok}), wrapScale={e_meas['wrapScale']} (<= 1.01: {wrap_scale_ok}), ratio={e_meas['ratio']} (0.99~1.01: {ratio_ok})")
                else:
                    print(f"✅ [PASS (e)] imgScale={e_meas['imgScale']:.3f} (<= 1.01), wrapScale={e_meas['wrapScale']:.3f} (<= 1.01), rectW/styleW ratio={e_meas['ratio']:.3f} (0.99~1.01)")
                    print(f"    img.style.width={e_meas['styleWidth']}px, img.getBoundingClientRect().width={e_meas['rectWidth']}px")
                    print(f"    wrapper transform='{e_meas['wrapTransform']}', img transform='{e_meas['imgTransform']}'")

            await ctx_e.close()
            await browser.close()

    finally:
        try:
            srv.kill()
        except Exception:
            pass

    # Generate contact sheet for the 23 375px shots
    if len(shot_list) == 23:
        make_contact_sheet(shot_list, CONTACT_PATH)
    else:
        print(f"⚠️ Expected 23 shots for contact sheet, got {len(shot_list)}")

    # Print Table (a) with 46 rows
    print("\n" + "=" * 100)
    print("📋 [Gate (a) Measurements Table - 46 Rows (23 combinations x 2 viewports)]")
    print("=" * 100)
    print(f"{'VP':<9} | {'Housing':<8} | {'Slug':<12} | {'ContentW':<8} | {'StageW':<7} | {'TargetR':<7} | {'ActualR':<7} | {'Left':<7} | {'Right':<7} | {'Bottom%':<8} | {'Status'}")
    print("-" * 100)
    all_a_pass = True
    for r in table_rows:
        status_str = "PASS" if r["pass"] else "FAIL"
        if not r["pass"]:
            all_a_pass = False
        print(f"{r['vp']:<9} | {r['housing']:<8} | {r['slug']:<12} | {r['content_w']:<8} | {r['stage_w']:<7} | {r['target_ratio']:<7.3f} | {r['actual_ratio']:<7.3f} | {r['content_left']:<7.1f} | {r['content_right']:<7.1f} | {r['bottom_pct']:<8.1f} | {status_str}")

    # Summary
    print("\n" + "=" * 80)
    print("🎯 [FINAL GATE EVALUATION RESULT]")
    print("=" * 80)
    print(f"Gate (a) 23 combinations x 2 viewports content in bounds: {'PASS' if (gates_passed['a'] and all_a_pass) else 'FAIL'}")
    print(f"Gate (b) 84a stand purifier bottom clearance (>= 4px):      {'PASS' if gates_passed['b'] else 'FAIL'}")
    print(f"Gate (c) Lineup sheet cards row height >= 100 & img > 0:    {'PASS' if gates_passed['c'] else 'FAIL'}")
    print(f"Gate (d) Desktop mouse drag up & right swipe:                {'PASS' if gates_passed['d'] else 'FAIL'}")
    print(f"Gate (e) 화질(선래스터/재래스터, transform scale<=1.01):   {'PASS' if gates_passed['e'] else 'FAIL'}")
    print(f"Console errors: {len(console_errors)} (Expected: 0)")
    if console_errors:
        for err in console_errors:
            print(f"  - {err}")

    # Save data to gate_results.json
    data_out = {
        "gates": gates_passed,
        "console_errors": console_errors,
        "quality_metrics": quality_metrics,
        "table": table_rows,
    }
    with open(os.path.join(C7_DIR, "gate_results.json"), "w", encoding="utf-8") as fp:
        json.dump(data_out, fp, ensure_ascii=False, indent=2)

    total_pass = (gates_passed["a"] and all_a_pass and gates_passed["b"] and gates_passed["c"] and gates_passed["d"] and gates_passed["e"] and len(console_errors) == 0 and len(table_rows) == 46)
    if total_pass:
        print("\n🎉 ALL C7 GATES PASSED! (Exit code 0)")
        sys.exit(0)
    else:
        print("\n💥 ONE OR MORE GATES FAILED! (Exit code 1)")
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(run())
