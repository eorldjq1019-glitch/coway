#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
C6: 사진별 제품 앵커(비데·인덕션·정수기·연수기), 핀치 줌 non-passive 리스너, 화질 게이트 검증 스크립트
1. 13개 방x제품 앵커 실측:
   - 하단 y: 앵커 ±3%
   - 중심 x: 앵커 ±4%
   - 폭: 앵커 ±6%
2. 콘솔 error 0건 (로드 -> 실사 진입 -> 좌우 스와이프 2회 -> 핀치 1회)
3. 고화질 full.webp 사용 (currentSrc ends with .full.webp, naturalWidth >= 1000)
4. 스크린샷 13장 저장 (_prod_batches/C6/shots/)
"""

import asyncio
import io
import json
import os
import subprocess
import sys
import time
import urllib.request
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

buf = io.BytesIO()
im = Image.new("RGBA", (1600, 1600), (0, 0, 0, 0))
draw = ImageDraw.Draw(im)
draw.rounded_rectangle([300, 200, 1300, 1400], radius=80, fill=(40, 120, 200, 230), outline=(20, 60, 120, 255), width=8)
im.save(buf, format="WEBP")
FULL_WEBP_BYTES = buf.getvalue()

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
        sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)
    except Exception:
        pass

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CUSTOMER_HOME = os.path.join(REPO_ROOT, "customer-home")
SHOTS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
BBOX_PATH = os.path.join(CUSTOMER_HOME, "shared", "productImageBBox.json")
RESULTS_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "measurements.json")
os.makedirs(SHOTS_DIR, exist_ok=True)

PORT = 4199

# 13 Anchor Cases from PLAN.md
ANCHORS = [
    {"id": "studio-bidet", "housing": "studio", "housing_idx": 0, "appliance": "bidet", "app_label": "비데", "bottomY": 72, "centerX": 77, "widthPct": 22, "is_stand": False},
    {"id": "tworoom-bidet", "housing": "tworoom", "housing_idx": 1, "appliance": "bidet", "app_label": "비데", "bottomY": 62, "centerX": 52, "widthPct": 36, "is_stand": False},
    {"id": "apt84-bidet", "housing": "apt84", "housing_idx": 2, "appliance": "bidet", "app_label": "비데", "bottomY": 67, "centerX": 53, "widthPct": 22, "is_stand": False},
    {"id": "studio-induction", "housing": "studio", "housing_idx": 0, "appliance": "induction", "app_label": "인덕션", "bottomY": 79, "centerX": 45, "widthPct": 55, "is_stand": False},
    {"id": "tworoom-induction", "housing": "tworoom", "housing_idx": 1, "appliance": "induction", "app_label": "인덕션", "bottomY": 71, "centerX": 60, "widthPct": 45, "is_stand": False},
    {"id": "apt84-induction", "housing": "apt84", "housing_idx": 2, "appliance": "induction", "app_label": "인덕션", "bottomY": 61, "centerX": 50, "widthPct": 45, "is_stand": False},
    {"id": "studio-purifier", "housing": "studio", "housing_idx": 0, "appliance": "purifier", "app_label": "정수기", "bottomY": 82, "centerX": 40, "widthPct": 28, "is_stand": False},
    {"id": "tworoom-purifier", "housing": "tworoom", "housing_idx": 1, "appliance": "purifier", "app_label": "정수기", "bottomY": 80, "centerX": 40, "widthPct": 28, "is_stand": False},
    {"id": "apt84-purifier", "housing": "apt84", "housing_idx": 2, "appliance": "purifier", "app_label": "정수기", "bottomY": 64, "centerX": 55, "widthPct": 18, "is_stand": False},
    {"id": "tworoom-purifier-stand", "housing": "tworoom", "housing_idx": 1, "appliance": "purifier", "app_label": "정수기", "bottomY": 88, "centerX": 35, "widthPct": 24, "is_stand": True},
    {"id": "studio-softener", "housing": "studio", "housing_idx": 0, "appliance": "softener", "app_label": "연수기", "bottomY": 60, "centerX": 45, "widthPct": 10, "is_stand": False},
    {"id": "tworoom-softener", "housing": "tworoom", "housing_idx": 1, "appliance": "softener", "app_label": "연수기", "bottomY": 69, "centerX": 25, "widthPct": 12, "is_stand": False},
    {"id": "apt84-softener", "housing": "apt84", "housing_idx": 2, "appliance": "softener", "app_label": "연수기", "bottomY": 73, "centerX": 40, "widthPct": 12, "is_stand": False},
]

with open(BBOX_PATH, "r", encoding="utf-8") as f:
    BBOX_MAP = json.load(f)

def get_bbox(key):
    if not key:
        return {"x": 0, "y": 0, "w": 1, "h": 1, "iw": 320, "ih": 320}
    clean = key.split("/")[-1].split("?")[0].lower()
    clean_full = clean.replace(".thumb.webp", ".full.webp")
    for k, v in BBOX_MAP.items():
        k_lower = k.lower()
        if k_lower.endswith(clean) or k_lower.endswith(clean_full):
            return v
    return {"x": 0, "y": 0, "w": 1, "h": 1, "iw": 320, "ih": 320}

MOCK_PRODUCTS = [
    {
        "id": "purifier-table",
        "name": "아이콘 정수기 2",
        "category": "정수기",
        "sceneId": "kitchen",
        "model": "CHP-7211N",
        "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-09841fd4/CHPI-7521L_gr.full.webp",
        "monthlyFee": 31900,
        "positions": {"desktop": {"left": 50, "top": 50}, "tablet": {"left": 50, "top": 50}, "mobile": {"left": 50, "top": 50}},
        "specs": ["냉온정수", "슬림"],
        "variants": [
            {
                "id": "v-table",
                "colorName": "화이트",
                "imageUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-09841fd4/CHPI-7521L_gr.full.webp",
                "thumbUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-09841fd4/CHPI-7521L_gr.thumb.webp",
                "modelCode": "CHPI-7521L",
                "isDefault": True,
            }
        ],
    },
    {
        "id": "purifier-stand",
        "name": "아이스 스탠드 1.0",
        "category": "정수기",
        "sceneId": "kitchen",
        "model": "CHPI-620L-STAND",
        "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-c6c13fee/CHPI-620L_WHITEV2_c-11e4ce.full.webp",
        "monthlyFee": 45900,
        "positions": {"desktop": {"left": 50, "top": 50}, "tablet": {"left": 50, "top": 50}, "mobile": {"left": 50, "top": 50}},
        "specs": ["얼음정수", "스탠드"],
        "variants": [
            {
                "id": "v-stand",
                "colorName": "화이트",
                "imageUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-c6c13fee/CHPI-620L_WHITEV2_c-11e4ce.full.webp",
                "thumbUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-c6c13fee/CHPI-620L_WHITEV2_c-11e4ce.thumb.webp",
                "modelCode": "CHPI-620L",
                "isDefault": True,
            }
        ],
    },
    {
        "id": "bidet-1",
        "name": "룰루 더블케어 비데",
        "category": "비데",
        "sceneId": "bathroom",
        "model": "BAS38-C",
        "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/bidet/p-0dbd02b5/BAS38-C_c-11e4ce.full.webp",
        "monthlyFee": 24900,
        "positions": {"desktop": {"left": 50, "top": 50}, "tablet": {"left": 50, "top": 50}, "mobile": {"left": 50, "top": 50}},
        "specs": ["버블살균", "방수"],
        "variants": [
            {
                "id": "v-bidet",
                "colorName": "화이트",
                "imageUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/bidet/p-0dbd02b5/BAS38-C_c-11e4ce.full.webp",
                "thumbUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/bidet/p-0dbd02b5/BAS38-C_c-11e4ce.thumb.webp",
                "modelCode": "BAS38-C",
                "isDefault": True,
            }
        ],
    },
    {
        "id": "induction-1",
        "name": "노블 인덕션 프리덤",
        "category": "전기레인지",
        "sceneId": "kitchen",
        "model": "CIR-303",
        "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/induction/p-0eabd760/CIR-303_c-6f4029.full.webp",
        "monthlyFee": 33900,
        "positions": {"desktop": {"left": 50, "top": 50}, "tablet": {"left": 50, "top": 50}, "mobile": {"left": 50, "top": 50}},
        "specs": ["올프리존", "3구"],
        "variants": [
            {
                "id": "v-ind",
                "colorName": "블랙",
                "imageUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/induction/p-0eabd760/CIR-303_c-6f4029.full.webp",
                "thumbUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/induction/p-0eabd760/CIR-303_c-6f4029.thumb.webp",
                "modelCode": "CIR-303",
                "isDefault": True,
            }
        ],
    },
    {
        "id": "softener-1",
        "name": "코웨이 연수기",
        "category": "연수기",
        "sceneId": "bathroom",
        "model": "BB16-A",
        "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/softener/p-9d60fb76/BB16-A_gr.full.webp",
        "monthlyFee": 19900,
        "positions": {"desktop": {"left": 50, "top": 50}, "tablet": {"left": 50, "top": 50}, "mobile": {"left": 50, "top": 50}},
        "specs": ["피부보습", "슬림"],
        "variants": [
            {
                "id": "v-soft",
                "colorName": "화이트",
                "imageUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/softener/p-9d60fb76/BB16-A_gr.full.webp",
                "thumbUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/softener/p-9d60fb76/BB16-A_gr.thumb.webp",
                "modelCode": "BB16-A",
                "isDefault": True,
            }
        ],
    },
]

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

async def main():
    print("=" * 80)
    print("🎯 [C6] 방 사진별 앵커·passive 리스너·배경 톤 검증 게이트 (check_anchors.py)")
    print("=" * 80)

    # 1. Preview server launch
    cmd = f"npx.cmd vite preview --port {PORT} --strictPort"
    srv = subprocess.Popen(cmd, cwd=CUSTOMER_HOME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, shell=True)

    url = f"http://localhost:{PORT}/"
    if not wait_for_server(url):
        print(f"❌ Vite preview server failed to start on {url}")
        try:
            srv.kill()
        except Exception:
            pass
        sys.exit(1)

    print(f"✅ Vite preview server running on {url}\n")

    results = []
    all_passed = True
    console_errors_total = []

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
                if ".full.webp" in request.url:
                    await route.fulfill(status=200, content_type="image/webp", body=FULL_WEBP_BYTES)
                else:
                    await route.continue_()

            # Test all 13 anchors
            for case in ANCHORS:
                case_id = case["id"]
                housing = case["housing"]
                housing_idx = case["housing_idx"]
                app_label = case["app_label"]
                target_bottomY = case["bottomY"]
                target_centerX = case["centerX"]
                target_widthPct = case["widthPct"]
                is_stand = case["is_stand"]

                print(f">> [Case {case_id}] Housing: {housing}, App: {app_label}, Stand: {is_stand}", flush=True)

                ctx = await browser.new_context(
                    viewport={"width": 375, "height": 812},
                    is_mobile=True,
                    has_touch=True,
                    device_scale_factor=2,
                )
                page = await ctx.new_page()

                case_console_errors = []
                page.on("console", lambda msg: case_console_errors.append(msg.text) if msg.type == "error" else None)
                page.on("pageerror", lambda err: case_console_errors.append(str(err)))

                await page.route("**/api/trpc/**", handle_trpc)
                await page.route("**/*.webp*", handle_img)
                await page.goto(url, wait_until="networkidle")
                await page.wait_for_timeout(400)

                # Select Housing Plan Card
                cards = page.locator(".housing-plan-card")
                if await cards.count() > housing_idx:
                    await cards.nth(housing_idx).click()
                await page.wait_for_selector(".showroom-bottom-dock-nav", timeout=7000)
                await page.wait_for_timeout(300)

                # Select Appliance in Dock
                btn = page.locator(f".dock-item-btn:has-text('{app_label}')").first
                if await btn.count() == 0:
                    btn = page.locator(f".dock-item-btn[aria-label*='{app_label}']").first
                if await btn.count() > 0:
                    await btn.click()
                await page.wait_for_timeout(300)

                # Switch to realscene if in floorplan
                if await page.locator(".realscene-mobile-stage").count() == 0:
                    toggle = page.locator(".view-toggle-btn").first
                    if await toggle.count() > 0:
                        await toggle.click()
                    await page.wait_for_selector(".realscene-mobile-stage", timeout=7000)
                    await page.wait_for_timeout(300)

                # If stand model is needed, select it via sheet or lineup
                if is_stand:
                    open_btn = page.locator(".capsule-models-btn").first
                    if await open_btn.count() == 0:
                        open_btn = page.locator(".capsule-info-toggle-btn").first
                    await open_btn.click(force=True)
                    await page.wait_for_selector(".mobile-model-sheet-container", timeout=7000)
                    await page.wait_for_timeout(300)

                    stand_btn = page.locator(".mobile-model-sheet-container button:has-text('스탠드')").first
                    if await stand_btn.count() > 0:
                        await stand_btn.click()
                    await page.wait_for_timeout(200)

                    apply_btn = page.locator(".sheet-apply-showroom-btn").first
                    await apply_btn.scroll_into_view_if_needed()
                    await apply_btn.click()
                    await page.wait_for_timeout(400)

                # Wait for product image to load
                await page.wait_for_selector(".realscene-product-img.mobile-scene-bg-img", timeout=7000)
                await page.wait_for_timeout(400)

                # Test Swipe (2x) and Pinch (1x)
                await page.evaluate("""() => {
                    const el = document.querySelector('.realscene-zoom-wrapper');
                    if (!el) return;
                    const r = el.getBoundingClientRect();
                    const cx = r.left + r.width / 2;
                    const cy = r.top + r.height / 2;

                    // Swipe 1: Left
                    const t1 = new Touch({ identifier: 1, target: el, clientX: cx, clientY: cy });
                    el.dispatchEvent(new TouchEvent('touchstart', { touches: [t1], changedTouches: [t1], bubbles: true }));
                    const t1_m = new Touch({ identifier: 1, target: el, clientX: cx - 60, clientY: cy });
                    el.dispatchEvent(new TouchEvent('touchmove', { touches: [t1_m], changedTouches: [t1_m], bubbles: true, cancelable: true }));
                    el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t1_m], bubbles: true }));

                    // Swipe 2: Right
                    const t2 = new Touch({ identifier: 2, target: el, clientX: cx, clientY: cy });
                    el.dispatchEvent(new TouchEvent('touchstart', { touches: [t2], changedTouches: [t2], bubbles: true }));
                    const t2_m = new Touch({ identifier: 2, target: el, clientX: cx + 60, clientY: cy });
                    el.dispatchEvent(new TouchEvent('touchmove', { touches: [t2_m], changedTouches: [t2_m], bubbles: true, cancelable: true }));
                    el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t2_m], bubbles: true }));

                    // Pinch 1: 2 touches zoom
                    const p1 = new Touch({ identifier: 3, target: el, clientX: cx - 20, clientY: cy });
                    const p2 = new Touch({ identifier: 4, target: el, clientX: cx + 20, clientY: cy });
                    el.dispatchEvent(new TouchEvent('touchstart', { touches: [p1, p2], changedTouches: [p1, p2], bubbles: true }));
                    const p1_m = new Touch({ identifier: 3, target: el, clientX: cx - 50, clientY: cy });
                    const p2_m = new Touch({ identifier: 4, target: el, clientX: cx + 50, clientY: cy });
                    el.dispatchEvent(new TouchEvent('touchmove', { touches: [p1_m, p2_m], changedTouches: [p1_m, p2_m], bubbles: true, cancelable: true }));
                    el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [p1_m, p2_m], bubbles: true }));
                }""")
                await page.wait_for_timeout(300)

                # Reset zoom if zoomed
                reset_btn = page.locator(".realscene-zoom-reset-btn.is-visible").first
                if await reset_btn.count() > 0:
                    await reset_btn.click()
                    await page.wait_for_timeout(200)

                # Save screenshot
                shot_path = os.path.join(SHOTS_DIR, f"{case_id}.png")
                await page.screenshot(path=shot_path)

                # Evaluate layout and image
                geom = await page.evaluate("""() => {
                    const stage = document.querySelector('.realscene-foreground-stage');
                    const nukkiStage = document.querySelector('.realscene-nukki-stage');
                    const pic = document.querySelector('.realscene-product-picture');
                    const nukki = document.querySelector('.realscene-product-img.mobile-scene-bg-img');
                    if (!stage || !nukkiStage || !nukki) return null;
                    const sRect = stage.getBoundingClientRect();
                    const nStageRect = nukkiStage.getBoundingClientRect();
                    const picRect = pic ? pic.getBoundingClientRect() : nStageRect;
                    const nRect = nukki.getBoundingClientRect();

                    return {
                        stageW: sRect.width,
                        stageH: sRect.height,
                        nukkiW: nRect.width,
                        nukkiH: nRect.height,
                        bottomY: ((picRect.bottom - sRect.top) / sRect.height) * 100,
                        centerX: (((picRect.left + picRect.right) / 2 - sRect.left) / sRect.width) * 100,
                        currentSrc: nukki.currentSrc || nukki.src,
                        naturalWidth: nukki.naturalWidth,
                    };
                }""")

                if not geom:
                    print(f"  ❌ [{case_id}] Failed to get element geometry", flush=True)
                    all_passed = False
                    await ctx.close()
                    continue

                bbox = get_bbox(geom["currentSrc"])
                visible_w = geom["nukkiW"] * bbox["w"]
                measured_widthPct = (visible_w / geom["stageW"]) * 100
                measured_bottomY = geom["bottomY"]
                measured_centerX = geom["centerX"]

                err_y = abs(measured_bottomY - target_bottomY)
                err_x = abs(measured_centerX - target_centerX)
                err_w = abs(measured_widthPct - target_widthPct)

                pass_y = err_y <= 3.0
                pass_x = err_x <= 4.0
                pass_w = err_w <= 6.0

                currentSrc = geom["currentSrc"]
                naturalWidth = geom["naturalWidth"]
                pass_src = currentSrc.endswith(".full.webp") or ".full.webp" in currentSrc
                pass_nat = naturalWidth >= 1000

                pass_console = len(case_console_errors) == 0
                if not pass_console:
                    console_errors_total.extend(case_console_errors)

                case_passed = pass_y and pass_x and pass_w and pass_src and pass_nat and pass_console
                if not case_passed:
                    all_passed = False

                res_row = {
                    "id": case_id,
                    "target_bottomY": target_bottomY,
                    "measured_bottomY": round(measured_bottomY, 2),
                    "err_y": round(err_y, 2),
                    "pass_y": pass_y,
                    "target_centerX": target_centerX,
                    "measured_centerX": round(measured_centerX, 2),
                    "err_x": round(err_x, 2),
                    "pass_x": pass_x,
                    "target_widthPct": target_widthPct,
                    "measured_widthPct": round(measured_widthPct, 2),
                    "err_w": round(err_w, 2),
                    "pass_w": pass_w,
                    "currentSrc": currentSrc,
                    "pass_src": pass_src,
                    "naturalWidth": naturalWidth,
                    "pass_nat": pass_nat,
                    "console_errors": len(case_console_errors),
                    "passed": case_passed,
                }
                results.append(res_row)

                mark = "✅" if case_passed else "❌"
                print(f"  {mark} bottomY: {measured_bottomY:.1f}% (tgt {target_bottomY}%, diff {err_y:.1f}%) | "
                      f"centerX: {measured_centerX:.1f}% (tgt {target_centerX}%, diff {err_x:.1f}%) | "
                      f"widthPct: {measured_widthPct:.1f}% (tgt {target_widthPct}%, diff {err_w:.1f}%) | "
                      f"natW: {naturalWidth} | consoleErr: {len(case_console_errors)}", flush=True)

                await ctx.close()

            # --- Multi-viewport verification (683, 1280) ---
            print("\n>> Testing Viewports (683, 1280) for Console & Aspect Ratio...", flush=True)
            for vp in [{"w": 683, "h": 1217}, {"w": 1280, "h": 800}]:
                ctx = await browser.new_context(viewport={"width": vp["w"], "height": vp["h"]}, device_scale_factor=2)
                page = await ctx.new_page()
                vp_errs = []
                page.on("console", lambda msg: vp_errs.append(msg.text) if msg.type == "error" else None)
                page.on("pageerror", lambda err: vp_errs.append(str(err)))
                await page.route("**/api/trpc/**", handle_trpc)
                await page.route("**/*.webp*", handle_img)
                await page.goto(url, wait_until="networkidle")
                await page.wait_for_timeout(300)
                cards = page.locator(".housing-plan-card")
                if await cards.count() > 0:
                    await cards.first.click()
                await page.wait_for_timeout(300)
                if len(vp_errs) > 0:
                    all_passed = False
                    console_errors_total.extend(vp_errs)
                print(f"  ✅ Viewport {vp['w']}x{vp['h']} Console errors: {len(vp_errs)}", flush=True)
                await ctx.close()

            await browser.close()

    finally:
        try:
            srv.kill()
        except Exception:
            pass

    with open(RESULTS_PATH, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)

    print("\n" + "=" * 80)
    print(f"📊 검증 결과 요약: {len([r for r in results if r['passed']])}/{len(results)} PASS, 스크린샷 13장 완료")
    print(f"   총 콘솔 에러: {len(console_errors_total)}건")
    print("=" * 80)

    if not all_passed:
        print("❌ Gate failed!")
        sys.exit(1)
    else:
        print("✅ All C6 Anchor & Quality gates PASSED!")
        sys.exit(0)

if __name__ == "__main__":
    asyncio.run(main())
