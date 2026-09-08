#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
C9: 고객앱 보완 5건 묶음(모바일 375 우선) 검증 게이트 스크립트
(vite preview + Playwright Chromium)
"""

import asyncio
import io
import json
import os
import re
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
C9_DIR = os.path.dirname(os.path.abspath(__file__))
SHOTS_DIR = os.path.join(C9_DIR, "shots")
CONTACT_PATH = os.path.join(C9_DIR, "contact_c9.png")
RESULTS_PATH = os.path.join(C9_DIR, "gate_results.json")

PORT = 4219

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
        "dimensions": {"widthMm": 260, "depthMm": 420, "heightMm": 450},
        "rentalPlans": {"60": 31900},
        "variants": [{
            "id": f"v-{c['slug']}",
            "colorName": "기본",
            "imageUrl": full_url,
            "thumbUrl": thumb_url,
            "modelCode": c["model"],
            "isDefault": True,
        }],
    })

def wait_for_server(url, timeout=20):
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
    cols = 6
    rows = (len(shot_paths) + cols - 1) // cols
    cell_w, cell_h = 160, 320
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (20, 20, 24))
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
        draw.rectangle([x0, y0, x0 + cell_w - 1, y0 + 20], fill=(0, 0, 0, 190))
        draw.text((x0 + 4, y0 + 3), lbl[:20], fill=(255, 255, 255))
        draw.rectangle([x0, y0, x0 + cell_w - 1, y0 + cell_h - 1], outline=(50, 50, 60), width=1)

    sheet.save(out_path, format="PNG")
    print(f"✅ Contact sheet saved: {out_path} ({sheet.width}x{sheet.height}, {cols} cols x {rows} rows, {len(shot_paths)} items)")

async def run():
    print("=" * 80)
    print("🎯 [C9] 고객앱 묶음 보완 검증 게이트 (폭 상한·할인액 단일화·크래시 가드·조직명·모바일 잘림)")
    print("=" * 80)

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
    gate_details = {}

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
                    elif "pricingRules.get" in proc:
                        val = {"cards": []}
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

            # =========================================================================
            # GATE (a): 폭 상한 검증 (375x812 주력 & 1280x800)
            # =========================================================================
            print("\n==================== GATE (a): 제품 폭 상한 검증 ====================")
            viewports = [
                {"name": "375x812", "w": 375, "h": 812, "is_mobile": True, "has_touch": True},
                {"name": "1280x800", "w": 1280, "h": 800, "is_mobile": False, "has_touch": False},
            ]

            areas_by_housing = {}

            for vp in viewports:
                vp_name = vp["name"]
                for h_info in HOUSINGS:
                    h_id = h_info["id"]
                    h_idx = h_info["idx"]
                    slugs = h_info["slugs"]
                    if h_id not in areas_by_housing:
                        areas_by_housing[h_id] = []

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

                    for slug in slugs:
                        c_meta = CAT_BY_SLUG[slug]
                        korean_label = c_meta["label"]

                        dock_btn = page.locator(".dock-item-btn").filter(has_text=korean_label).first
                        await dock_btn.scroll_into_view_if_needed()
                        await dock_btn.click(force=True)
                        await page.wait_for_timeout(250)

                        meas = await page.evaluate("""() => {
                            const outerStage = document.querySelector('[data-testid="realscene-stage"]');
                            const foreground = document.querySelector('.realscene-foreground-stage');
                            const isLandscape = window.matchMedia('(min-aspect-ratio: 1/1)').matches;
                            const stage = (isLandscape && foreground) ? foreground : (outerStage || foreground);
                            const img = document.querySelector('.realscene-product-img.mobile-scene-bg-img');
                            if (!stage || !img) return null;
                            const s = stage.getBoundingClientRect();
                            const i = img.getBoundingClientRect();
                            return {
                                stage: { left: s.left, top: s.top, right: s.right, bottom: s.bottom, width: s.width, height: s.height },
                                img: { left: i.left, top: i.top, right: i.right, bottom: i.bottom, width: i.width, height: i.height }
                            };
                        }""")

                        if not meas:
                            print(f"❌ Stage/img not found for {vp_name}/{h_id}/{slug}")
                            gates_passed["a"] = False
                            continue

                        s_box = meas["stage"]
                        i_box = meas["img"]
                        path_full = f"{c_meta['path']}.full.webp"
                        bbox = get_bbox(path_full)

                        content_w = bbox["w"] * i_box["width"]
                        content_h = bbox["h"] * i_box["height"]
                        width_ratio = content_w / s_box["width"]
                        height_ratio = content_h / s_box["height"]
                        area = content_w * content_h

                        if vp_name == "375x812":
                            areas_by_housing[h_id].append({"slug": slug, "area": area})

                        # Check width cap: non-lying <= 0.525, lying <= 0.63
                        is_lying = slug == "mattress"
                        if is_lying:
                            width_cap_ok = 0.50 <= width_ratio <= 0.63
                            capped = False
                        else:
                            width_cap_ok = width_ratio <= 0.525
                            capped = width_ratio >= 0.48 or height_ratio < 0.30

                        # Height check for uncapped: 0.34 +- 0.04
                        if not is_lying and not capped:
                            height_ok = 0.295 <= height_ratio <= 0.385
                        else:
                            height_ok = True

                        item_ok = width_cap_ok and height_ok
                        if not item_ok:
                            gates_passed["a"] = False
                            print(f"⚠️ [FAIL (a)] {vp_name} {h_id} {slug}: wRatio={width_ratio:.3f}, hRatio={height_ratio:.3f}, capped={capped}")

                        table_rows.append({
                            "vp": vp_name,
                            "housing": h_id,
                            "slug": slug,
                            "content_w": round(content_w, 1),
                            "content_h": round(content_h, 1),
                            "width_ratio": round(width_ratio, 3),
                            "height_ratio": round(height_ratio, 3),
                            "capped": capped,
                            "pass": item_ok,
                        })

                        if vp_name == "375x812":
                            shot_file = os.path.join(SHOTS_DIR, f"{h_id}-{slug}.png")
                            await page.locator("[data-testid='realscene-stage']").screenshot(path=shot_file)
                            shot_list.append((f"{h_id}-{slug}", shot_file))

                    await ctx.close()

            # Area ratio max/min <= 3.0 across standing products in each housing
            for h_id, items in areas_by_housing.items():
                standing_items = [it for it in items if it["slug"] != "mattress"]
                if standing_items:
                    area_vals = [it["area"] for it in standing_items]
                    area_ratio = max(area_vals) / min(area_vals) if min(area_vals) > 0 else 999
                    print(f"ℹ️ Housing [{h_id}] Standing Area max/min ratio: {area_ratio:.2f} (<= 3.0 required)")
                    if area_ratio > 3.0:
                        print(f"⚠️ [FAIL (a)] Standing area ratio {area_ratio:.2f} exceeds 3.0 in {h_id}")
                        gates_passed["a"] = False
            
            gate_details["a"] = {"passed": gates_passed["a"], "combinations_checked": len(table_rows)}
            print(f"✅ Gate (a) completed: {gates_passed['a']}")

            # =========================================================================
            # GATE (b): 제휴카드 할인액 단일화 검증
            # =========================================================================
            print("\n==================== GATE (b): 제휴카드 할인액 단일화 검증 ====================")
            ctx_b1 = await browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
            page_b1 = await ctx_b1.new_page()

            async def handle_trpc_no_pricing(route, request):
                req_url = request.url
                is_batch = "batch=1" in req_url
                path = req_url.split("?")[0].split("/api/trpc/")[-1]
                procedures = path.split(",")
                res_list = []
                for proc in procedures:
                    if "products.published" in proc or "products.sceneOrders" in proc:
                        val = MOCK_PRODUCTS
                    elif "pricingRules.get" in proc:
                        val = None
                    else:
                        val = []
                    res_list.append({"result": {"data": {"json": val}}})
                body = json.dumps(res_list if is_batch else res_list[0])
                await route.fulfill(status=200, content_type="application/json", body=body)

            await page_b1.route("**/api/trpc/**", handle_trpc_no_pricing)
            await page_b1.route("**/*.webp*", handle_img)

            await page_b1.goto(url, wait_until="networkidle")
            await page_b1.wait_for_timeout(400)

            # Click housing card if selection screen visible
            cards_b1 = page_b1.locator(".housing-plan-card")
            if await cards_b1.count() > 0:
                await cards_b1.first.click()
                await page_b1.wait_for_timeout(300)

            # Switch to realscene if in floorplan
            if await page_b1.locator("[data-testid='realscene-stage']").count() == 0:
                toggle = page_b1.locator(".view-toggle-btn").first
                if await toggle.count() > 0:
                    await toggle.click()
                await page_b1.wait_for_selector("[data-testid='realscene-stage']", timeout=7000)

            # Open model sheet via capsule button
            capsule_btn = page_b1.locator(".capsule-info-toggle-btn, .capsule-models-btn").first
            if await capsule_btn.count() > 0:
                await capsule_btn.click()
                await page_b1.wait_for_timeout(400)

            body_text = await page_b1.inner_text("body")
            has_15k = "15,000" in body_text or "15000" in body_text
            has_13k = "13,000" in body_text or "13000" in body_text
            has_inquiry_notice = "상담 시 안내" in body_text

            if has_15k or has_13k:
                print(f"⚠️ [FAIL (b)] Hardcoded money found in no-pricing view: 15k={has_15k}, 13k={has_13k}")
                gates_passed["b"] = False
            if not has_inquiry_notice:
                print("⚠️ [FAIL (b)] Notice '상담 시 안내' not found in no-pricing view")
                gates_passed["b"] = False

            shot_b_sheet = os.path.join(SHOTS_DIR, "b_no_rules_sheet.png")
            await page_b1.screenshot(path=shot_b_sheet)
            shot_list.append(("b_no_rules_sheet", shot_b_sheet))

            # Close sheet if open, then take receipt shot
            close_btn = page_b1.locator(".sheet-close-btn, button[aria-label='Close']").first
            if await close_btn.count() > 0:
                await close_btn.click()
                await page_b1.wait_for_timeout(200)

            shot_b_receipt = os.path.join(SHOTS_DIR, "b_no_rules_receipt.png")
            await page_b1.screenshot(path=shot_b_receipt)
            shot_list.append(("b_no_rules_receipt", shot_b_receipt))

            await ctx_b1.close()

            # 2) pricingRules presence mock (custom discount: 14000)
            ctx_b2 = await browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
            page_b2 = await ctx_b2.new_page()

            async def handle_trpc_with_pricing(route, request):
                req_url = request.url
                is_batch = "batch=1" in req_url
                path = req_url.split("?")[0].split("/api/trpc/")[-1]
                procedures = path.split(",")
                res_list = []
                for proc in procedures:
                    if "products.published" in proc or "products.sceneOrders" in proc:
                        val = MOCK_PRODUCTS
                    elif "pricingRules.get" in proc:
                        val = {"cards": [{"id": "c1", "name": "국민카드", "tiers": [{"spendMin": 300000, "discount": 14000}]}]}
                    else:
                        val = []
                    res_list.append({"result": {"data": {"json": val}}})
                body = json.dumps(res_list if is_batch else res_list[0])
                await route.fulfill(status=200, content_type="application/json", body=body)

            await page_b2.route("**/api/trpc/**", handle_trpc_with_pricing)
            await page_b2.route("**/*.webp*", handle_img)

            await page_b2.goto(url, wait_until="networkidle")
            await page_b2.wait_for_timeout(400)

            cards_b2 = page_b2.locator(".housing-plan-card")
            if await cards_b2.count() > 0:
                await cards_b2.first.click()
                await page_b2.wait_for_timeout(300)

            if await page_b2.locator("[data-testid='realscene-stage']").count() == 0:
                toggle = page_b2.locator(".view-toggle-btn").first
                if await toggle.count() > 0:
                    await toggle.click()
                await page_b2.wait_for_selector("[data-testid='realscene-stage']", timeout=7000)

            capsule_btn2 = page_b2.locator(".capsule-info-toggle-btn, .capsule-models-btn").first
            if await capsule_btn2.count() > 0:
                await capsule_btn2.click()
                await page_b2.wait_for_timeout(400)

            body_text_b2 = await page_b2.inner_text("body")
            has_14k = "14,000" in body_text_b2 or "14000" in body_text_b2

            shot_b_rules = os.path.join(SHOTS_DIR, "b_with_rules.png")
            await page_b2.screenshot(path=shot_b_rules)
            shot_list.append(("b_with_rules", shot_b_rules))

            await ctx_b2.close()

            gate_details["b"] = {
                "passed": gates_passed["b"],
                "has_15k": has_15k,
                "has_13k": has_13k,
                "has_inquiry_notice": has_inquiry_notice,
                "has_14k_with_rules": has_14k,
            }
            print(f"✅ Gate (b) completed: {gates_passed['b']}")

            # =========================================================================
            # GATE (c): 크래시 가드 검증
            # =========================================================================
            print("\n==================== GATE (c): 크래시 가드 검증 ====================")
            ctx_c = await browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
            page_c = await ctx_c.new_page()
            c_errors = []
            page_c.on("console", lambda msg: c_errors.append(msg.text) if (msg.type == "error" and "Failed to load resource" not in msg.text and "favicon" not in msg.text) else None)
            page_c.on("pageerror", lambda err: c_errors.append(str(err)))

            mock_no_pos = [{**MOCK_PRODUCTS[0], "positions": None}]
            mock_consult = {
                "id": "c-test-1",
                "customerName": "테스트",
                "planJson": None,
                "status": "new",
                "preferredAt": None,
                "channel": "phone",
            }
            mock_plan = {
                "id": "sp-test-1",
                "title": "공유 플랜",
                "monthlyTotal": None,
                "items": None,
                "housingSize": "studio",
            }

            async def handle_trpc_c(route, request):
                req_url = request.url
                is_batch = "batch=1" in req_url
                path = req_url.split("?")[0].split("/api/trpc/")[-1]
                procedures = path.split(",")
                res_list = []
                for proc in procedures:
                    if "products.published" in proc or "products.sceneOrders" in proc:
                        val = mock_no_pos
                    elif "consultations.portal.get" in proc:
                        val = mock_consult
                    elif "sharePlan.resolve" in proc:
                        val = mock_plan
                    elif "intake.getPacketAndSchema" in proc:
                        val = {"packet": {"missingKeys": [], "isReady": True, "data": {}}, "schema": {"fields": []}}
                    elif "systemConfigs.intakeSchema" in proc or "intakeSchema" in proc:
                        val = {"fields": []}
                    elif "intake.getPacket" in proc:
                        val = {"missingKeys": [], "isReady": True, "data": {}}
                    elif "pricingRules.get" in proc:
                        val = {"cards": []}
                    else:
                        val = []
                    res_list.append({"result": {"data": {"json": val}}})
                body = json.dumps(res_list if is_batch else res_list[0])
                await route.fulfill(status=200, content_type="application/json", body=body)

            await page_c.route("**/api/trpc/**", handle_trpc_c)
            await page_c.route("**/*.webp*", handle_img)

            # c1: Product with missing positions
            await page_c.goto(url, wait_until="networkidle")
            await page_c.wait_for_timeout(400)
            cards_c1 = page_c.locator(".housing-plan-card")
            if await cards_c1.count() > 0:
                await cards_c1.first.click()
                await page_c.wait_for_timeout(300)

            no_pos_crashed = await page_c.locator('[role="alert"]').count() > 0 or len(c_errors) > 0
            if no_pos_crashed:
                print(f"⚠️ [FAIL (c1)] Crash on product without positions: {c_errors}")
                gates_passed["c"] = False
            shot_c1 = os.path.join(SHOTS_DIR, "c_no_positions.png")
            await page_c.screenshot(path=shot_c1)
            shot_list.append(("c_no_positions", shot_c1))

            # c2: Customer portal with missing planJson
            c_errors.clear()
            await page_c.goto(f"http://localhost:{PORT}/my-consultation/c-test-1", wait_until="networkidle")
            await page_c.wait_for_timeout(400)
            portal_crashed = await page_c.locator('[role="alert"]').count() > 0 or len(c_errors) > 0
            if portal_crashed:
                print(f"⚠️ [FAIL (c2)] Crash on portal without planJson: {c_errors}")
                gates_passed["c"] = False
            shot_c2 = os.path.join(SHOTS_DIR, "c_no_planjson.png")
            await page_c.screenshot(path=shot_c2)
            shot_list.append(("c_no_planjson", shot_c2))

            # c3: Shared plan page with missing monthlyTotal
            c_errors.clear()
            await page_c.goto(f"http://localhost:{PORT}/plan/sp-test-1", wait_until="networkidle")
            await page_c.wait_for_timeout(400)
            shared_crashed = await page_c.locator('[role="alert"]').count() > 0 or len(c_errors) > 0
            if shared_crashed:
                print(f"⚠️ [FAIL (c3)] Crash on shared plan without monthlyTotal: {c_errors}")
                gates_passed["c"] = False
            shot_c3 = os.path.join(SHOTS_DIR, "c_no_monthlytotal.png")
            await page_c.screenshot(path=shot_c3)
            shot_list.append(("c_no_monthlytotal", shot_c3))

            await ctx_c.close()
            gate_details["c"] = {"passed": gates_passed["c"]}
            print(f"✅ Gate (c) completed: {gates_passed['c']}")

            # =========================================================================
            # GATE (d): 조직명·도메인 정적 검증
            # =========================================================================
            print("\n==================== GATE (d): 조직명·도메인 정적 검증 ====================")
            pdf_path = os.path.join(CUSTOMER_HOME, "client", "src", "lib", "pdfEstimateUtils.ts")
            quote_img_path = os.path.join(CUSTOMER_HOME, "client", "src", "lib", "quoteImage.ts")
            crm_disp_path = os.path.join(CUSTOMER_HOME, "server", "db", "crmDispatcher.ts")
            partner_portal_path = os.path.join(CUSTOMER_HOME, "server", "routers", "partnerPortal.ts")

            with open(pdf_path, "r", encoding="utf-8") as f:
                pdf_content = f.read()
            with open(quote_img_path, "r", encoding="utf-8") as f:
                quote_img_content = f.read()
            with open(crm_disp_path, "r", encoding="utf-8") as f:
                crm_content = f.read()
            with open(partner_portal_path, "r", encoding="utf-8") as f:
                partner_content = f.read()

            pdf_has_direct = "직영점" in pdf_content
            quote_has_dept = "사업단" in quote_img_content
            crm_has_shop = "coway.shop" in crm_content
            partner_has_live = "coway.live" in partner_content

            if pdf_has_direct or quote_has_dept or crm_has_shop or partner_has_live:
                print(f"⚠️ [FAIL (d)] Forbidden org/domain found: direct={pdf_has_direct}, dept={quote_has_dept}, shop={crm_has_shop}, live={partner_has_live}")
                gates_passed["d"] = False

            ctx_d = await browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
            page_d = await ctx_d.new_page()
            await page_d.route("**/api/trpc/**", handle_trpc)
            await page_d.route("**/*.webp*", handle_img)
            await page_d.goto(url, wait_until="networkidle")
            shot_d = os.path.join(SHOTS_DIR, "d_org_name.png")
            await page_d.screenshot(path=shot_d)
            shot_list.append(("d_org_name", shot_d))
            await ctx_d.close()

            gate_details["d"] = {
                "passed": gates_passed["d"],
                "pdf_has_direct": pdf_has_direct,
                "quote_has_dept": quote_has_dept,
                "crm_has_shop": crm_has_shop,
                "partner_has_live": partner_has_live,
            }
            print(f"✅ Gate (d) completed: {gates_passed['d']}")

            # =========================================================================
            # GATE (e): 모바일 375 잘림 해소 검증 (scrollWidth <= clientWidth + 2)
            # =========================================================================
            print("\n==================== GATE (e): 모바일 375 잘림 해소 검증 ====================")
            ctx_e = await browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
            page_e = await ctx_e.new_page()
            await page_e.route("**/api/trpc/**", handle_trpc)
            await page_e.route("**/*.webp*", handle_img)

            await page_e.goto(url, wait_until="networkidle")
            await page_e.wait_for_timeout(500)

            # e1: Housing selection screen cards
            housing_title_overflow = await page_e.evaluate("""() => {
                const els = document.querySelectorAll('.housing-plan-card-content h3, .housing-plan-card-content span');
                let bad = 0;
                els.forEach(el => {
                    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) bad++;
                });
                return bad;
            }""")
            if housing_title_overflow > 0:
                print(f"⚠️ [FAIL (e1)] Housing selection has {housing_title_overflow} clipped text elements")
                gates_passed["e"] = False
            shot_e1 = os.path.join(SHOTS_DIR, "e_housing_selection.png")
            await page_e.screenshot(path=shot_e1)
            shot_list.append(("e_housing_selection", shot_e1))

            # Select studio housing
            await page_e.locator(".housing-plan-card").first.click()
            await page_e.wait_for_timeout(300)

            if await page_e.locator("[data-testid='realscene-stage']").count() == 0:
                toggle = page_e.locator(".view-toggle-btn").first
                if await toggle.count() > 0:
                    await toggle.click()
                await page_e.wait_for_selector("[data-testid='realscene-stage']", timeout=7000)

            # e2: MobileProductModelSheet
            capsule_e = page_e.locator(".capsule-info-toggle-btn, .capsule-models-btn").first
            if await capsule_e.count() > 0:
                await capsule_e.click()
                await page_e.wait_for_timeout(400)

            model_name_overflow = await page_e.evaluate("""() => {
                const els = document.querySelectorAll('.line-clamp-2');
                let bad = 0;
                els.forEach(el => {
                    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) bad++;
                });
                return bad;
            }""")
            if model_name_overflow > 0:
                print(f"⚠️ [FAIL (e2)] Model sheet has {model_name_overflow} clipped elements")
                gates_passed["e"] = False
            shot_e2 = os.path.join(SHOTS_DIR, "e_model_sheet.png")
            await page_e.screenshot(path=shot_e2)
            shot_list.append(("e_model_sheet", shot_e2))

            # e3: SizeCompareOverlay
            size_btn = page_e.locator("button").filter(has_text="치수").first
            if await size_btn.count() > 0:
                await size_btn.click()
                await page_e.wait_for_timeout(300)
            shot_e3 = os.path.join(SHOTS_DIR, "e_size_compare.png")
            await page_e.screenshot(path=shot_e3)
            shot_list.append(("e_size_compare", shot_e3))

            # e4: CatalogUnavailable banner
            async def handle_trpc_empty_catalog(route, request):
                req_url = request.url
                is_batch = "batch=1" in req_url
                res_list = [{"result": {"data": {"json": []}}}]
                body = json.dumps(res_list if is_batch else res_list[0])
                await route.fulfill(status=200, content_type="application/json", body=body)

            await page_e.unroute("**/api/trpc/**")
            await page_e.route("**/api/trpc/**", handle_trpc_empty_catalog)
            await page_e.goto(url, wait_until="networkidle")
            await page_e.wait_for_timeout(400)
            shot_e4 = os.path.join(SHOTS_DIR, "e_catalog_unavailable.png")
            await page_e.screenshot(path=shot_e4)
            shot_list.append(("e_catalog_unavailable", shot_e4))

            await ctx_e.close()
            gate_details["e"] = {"passed": gates_passed["e"]}
            print(f"✅ Gate (e) completed: {gates_passed['e']}")

            await browser.close()

    finally:
        try:
            srv.terminate()
            srv.kill()
        except Exception:
            pass

    # Save contact sheet
    make_contact_sheet(shot_list, CONTACT_PATH)

    # Save results JSON
    overall_pass = all(gates_passed.values())
    results_payload = {
        "batch": "C9",
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "overall_pass": overall_pass,
        "gates": gates_passed,
        "details": gate_details,
        "shots_count": len(shot_list),
        "table_rows": table_rows,
    }

    with open(RESULTS_PATH, "w", encoding="utf-8") as f:
        json.dump(results_payload, f, ensure_ascii=False, indent=2)

    print("\n" + "=" * 80)
    print(f"🏁 FINAL GATE STATUS: {'ALL PASS ✅' if overall_pass else 'FAIL ❌'}")
    print(f"   Shots created: {len(shot_list)} (minimum 23 required)")
    print(f"   Contact sheet: {CONTACT_PATH}")
    print(f"   Results JSON: {RESULTS_PATH}")
    print("=" * 80)

    if not overall_pass:
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(run())
