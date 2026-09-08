#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
C8: 실사 뷰 제품 크기 균일화(높이 기준 통일, 눕는 제품만 가로 기준)
검증 게이트 스크립트 (vite preview + Playwright Chromium)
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
C8_DIR = os.path.dirname(os.path.abspath(__file__))
SHOTS_DIR = os.path.join(C8_DIR, "shots")
CONTACT_PATH = os.path.join(C8_DIR, "contact_uniform.png")
RESULTS_PATH = os.path.join(C8_DIR, "gate_results.json")

PORT = 4218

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
    print("🎯 [C8] 실사 뷰 제품 크기 균일화 검증 (375x812, 1280x800, 23조합, Gate a-e)")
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
                {"name": "1280x800", "w": 1280, "h": 800, "is_mobile": False, "has_touch": False},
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
                            const o = outerStage ? outerStage.getBoundingClientRect() : s;
                            return {
                                stage: { left: s.left, top: s.top, right: s.right, bottom: s.bottom, width: s.width, height: s.height },
                                outer: { left: o.left, top: o.top, right: o.right, bottom: o.bottom, width: o.width, height: o.height },
                                img: { left: i.left, top: i.top, right: i.right, bottom: i.bottom, width: i.width, height: i.height, src: img.src }
                            };
                        }""")

                        if not meas:
                            print(f"❌ Could not find stage or product image for {vp_name} / {h_id} / {slug}")
                            gates_passed["a"] = False
                            continue

                        s_box = meas["stage"]
                        o_box = meas["outer"]
                        i_box = meas["img"]

                        path_full = f"{c_meta['path']}.full.webp"
                        bbox = get_bbox(path_full)

                        # Product content rect via bbox
                        content_left = i_box["left"] + bbox["x"] * i_box["width"]
                        content_w = bbox["w"] * i_box["width"]
                        content_h = bbox["h"] * i_box["height"]
                        content_bottom = i_box["top"] + (bbox["y"] + bbox["h"]) * i_box["height"]

                        height_ratio = content_h / s_box["height"]
                        width_ratio = content_w / s_box["width"]

                        # Gate (a): non-lying product height ratio in 0.34 +- 0.04 [0.30, 0.38]
                        if slug != "mattress":
                            gate_a_ok = 0.299 <= height_ratio <= 0.381
                            if not gate_a_ok:
                                gates_passed["a"] = False
                                print(f"⚠️ [FAIL (a)] {vp_name} {h_id} {slug}: height_ratio={height_ratio:.3f} not in [0.30, 0.38]")
                        else:
                            gate_a_ok = True

                        # Gate (b): lying product (mattress) width ratio in 0.58 +- 0.05 [0.53, 0.63]
                        if slug == "mattress":
                            gate_b_ok = 0.529 <= width_ratio <= 0.631
                            if not gate_b_ok:
                                gates_passed["b"] = False
                                print(f"⚠️ [FAIL (b)] {vp_name} {h_id} {slug}: width_ratio={width_ratio:.3f} not in [0.53, 0.63]")
                        else:
                            gate_b_ok = True

                        # Gate (c): content width <= stage width 78%, inside stage bounds
                        max_w_ok = content_w <= (s_box["width"] * 0.781)
                        left_ok = content_left >= (s_box["left"] - 2.5)
                        right_ok = (content_left + content_w) <= (s_box["right"] + 2.5)
                        gate_c_ok = max_w_ok and left_ok and right_ok
                        if not gate_c_ok:
                            gates_passed["c"] = False
                            print(f"⚠️ [FAIL (c)] {vp_name} {h_id} {slug}: max_w_ok={max_w_ok} (wRatio={width_ratio:.3f}), left_ok={left_ok}, right_ok={right_ok}")

                        # Gate (d): content bottom at 35% ~ 95% of stage height
                        bottom_pct = ((content_bottom - s_box["top"]) / s_box["height"]) * 100.0
                        gate_d_ok = 34.9 <= bottom_pct <= 95.1
                        if not gate_d_ok:
                            gates_passed["d"] = False
                            print(f"⚠️ [FAIL (d)] {vp_name} {h_id} {slug}: bottom_pct={bottom_pct:.1f}% not in [35%, 95%]")

                        item_passed = gate_a_ok and gate_b_ok and gate_c_ok and gate_d_ok

                        table_rows.append({
                            "vp": vp_name,
                            "housing": h_id,
                            "slug": slug,
                            "content_w": round(content_w, 1),
                            "content_h": round(content_h, 1),
                            "stage_w": round(s_box["width"], 1),
                            "stage_h": round(s_box["height"], 1),
                            "height_ratio": round(height_ratio, 3),
                            "width_ratio": round(width_ratio, 3),
                            "bottom_pct": round(bottom_pct, 1),
                            "gate_a": gate_a_ok,
                            "gate_b": gate_b_ok,
                            "gate_c": gate_c_ok,
                            "gate_d": gate_d_ok,
                            "pass": item_passed,
                        })

                        if vp_name == "375x812":
                            shot_file = os.path.join(SHOTS_DIR, f"{h_id}-{slug}.png")
                            await page.locator("[data-testid='realscene-stage']").screenshot(path=shot_file)
                            shot_list.append((f"{h_id}-{slug}", shot_file))

                    await ctx.close()

            # Gate (e): 확대 화질 회귀 방지 (375 DPR3)
            print("\n==================== GATE (e): 확대 화질 및 선래스터 유지 검증 ====================")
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

            e_meas = await page_e.evaluate(r"""() => {
                const img = document.querySelector('.realscene-product-img.mobile-scene-bg-img');
                const wrapper = img ? img.closest('.realscene-zoom-wrapper') : null;
                if (!img || !wrapper) return null;
                const imgT = window.getComputedStyle(img).transform;
                const wrapT = window.getComputedStyle(wrapper).transform;

                function parseScale(t) {
                    if (!t || t === 'none') return 1.0;
                    const m = t.match(/^matrix\(([^)]+)\)$/);
                    if (!m) return 1.0;
                    const parts = m[1].split(',').map(s => parseFloat(s.trim()));
                    const a = parts[0], b = parts[1];
                    return Math.sqrt(a * a + b * b);
                }

                const imgScale = parseScale(imgT);
                const wrapScale = parseScale(wrapT);
                const rect = img.getBoundingClientRect();
                const styleW = parseFloat(img.style.width) || rect.width;
                const ratio = styleW > 0 ? rect.width / styleW : 1.0;

                return {
                    imgTransform: imgT,
                    wrapTransform: wrapT,
                    imgScale: Math.round(imgScale * 1000) / 1000,
                    wrapScale: Math.round(wrapScale * 1000) / 1000,
                    rectWidth: Math.round(rect.width),
                    styleWidth: Math.round(styleW),
                    ratio: Math.round(ratio * 1000) / 1000
                };
            }""")

            if not e_meas:
                gates_passed["e"] = False
                print("❌ [FAIL (e)] Failed to evaluate zoom metrics")
            else:
                quality_metrics = e_meas
                e_ratio_ok = 0.99 <= e_meas["ratio"] <= 1.01
                e_scale_ok = abs(e_meas["imgScale"] - 1.0) <= 0.01
                e_ok = e_ratio_ok and e_scale_ok
                gates_passed["e"] = e_ok
                print(f"📊 [Gate (e)] ratio={e_meas['ratio']} (ok={e_ratio_ok}), imgScale={e_meas['imgScale']} (ok={e_scale_ok}), wrapScale={e_meas['wrapScale']}")
                if e_ok:
                    print("✅ [PASS (e)] 확대 화질 선래스터 정상 유지 (img transform scale 1.0, rect/style ratio 1.0)")
                else:
                    print("❌ [FAIL (e)] 선래스터 회귀 감지")

            await ctx_e.close()
            await browser.close()

    finally:
        try:
            srv.terminate()
            srv.wait(timeout=3)
        except Exception:
            try:
                srv.kill()
            except Exception:
                pass

    # Make contact sheet
    make_contact_sheet(shot_list, CONTACT_PATH)

    # Summary
    print("\n" + "=" * 80)
    print("📊 C8 게이트 최종 검증 결과")
    print("=" * 80)
    print(f"Gate (a) 높이 기준 통일 (0.34 ± 0.04): {'PASS' if gates_passed['a'] else 'FAIL'}")
    print(f"Gate (b) 눕는 제품 폭 통일 (0.58 ± 0.05): {'PASS' if gates_passed['b'] else 'FAIL'}")
    print(f"Gate (c) 폭 78% 이하 및 좌우 화면 안착: {'PASS' if gates_passed['c'] else 'FAIL'}")
    print(f"Gate (d) 콘텐츠 바닥 안착 (35% ~ 95%): {'PASS' if gates_passed['d'] else 'FAIL'}")
    print(f"Gate (e) 확대 화질 선래스터 유지: {'PASS' if gates_passed['e'] else 'FAIL'}")
    print(f"Console Errors: {len(console_errors)}건")

    all_passed = all(gates_passed.values()) and len(console_errors) == 0

    results_data = {
        "gates": gates_passed,
        "console_errors": console_errors,
        "quality_metrics": quality_metrics,
        "total_rows": len(table_rows),
        "passed_rows": sum(1 for r in table_rows if r["pass"]),
        "table": table_rows,
    }

    with open(RESULTS_PATH, "w", encoding="utf-8") as f:
        json.dump(results_data, f, ensure_ascii=False, indent=2)

    print(f"💾 Results saved to {RESULTS_PATH}")

    if all_passed:
        print("\n🎉 [C8 전 게이트 통과] 실사 뷰 제품 크기 균일화 검증 성공!")
        sys.exit(0)
    else:
        print("\n💥 [C8 게이트 실패] 위의 실패 항목을 확인하세요.")
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(run())
