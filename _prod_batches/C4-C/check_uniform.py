"""
C4-C: Product Cutout Uniform Size Verification Gate (Playwright Chrome)
Validates:
1. Visible content size within +/-6% of target across 8 categories at 3 viewports (375, 683, 1280)
2. Rotation of 3 models within the same category has deviation <= 6%
3. Bottom dock 8 icons content height deviation <= 15%
4. Takes at least 9 screenshots in _prod_batches/C4-C/shots/
"""

import asyncio
import json
import os
import subprocess
import sys
import time
import urllib.request
from playwright.async_api import async_playwright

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

PORT = 4198

VIEWPORTS = [
    {"name": "mobile-375", "width": 375, "height": 812, "is_mobile": True},
    {"name": "tablet-683", "width": 683, "height": 1217, "is_mobile": True},
    {"name": "desktop-1280", "width": 1280, "height": 800, "is_mobile": False},
]

APPLIANCES = [
    {"id": "purifier", "name": "정수기", "type": "height", "ratio": 0.48},
    {"id": "air", "name": "공기청정기", "type": "height", "ratio": 0.48},
    {"id": "bidet", "name": "비데", "type": "height", "ratio": 0.40},
    {"id": "mattress", "name": "매트리스", "type": "width", "ratio": 0.62},
    {"id": "induction", "name": "인덕션", "type": "width", "ratio": 0.62},
    {"id": "softener", "name": "연수기", "type": "height", "ratio": 0.48},
    {"id": "style", "name": "의류청정", "type": "height", "ratio": 0.48},
    {"id": "massage", "name": "안마의자", "type": "height", "ratio": 0.40},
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

async def run_uniform_gate():
    print("=" * 80)
    print("🎯 [C4-C] 누끼 균일 크기 검증 게이트 (check_uniform.py)")
    print("=" * 80)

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
        srv.kill()
        sys.exit(1)

    print(f"✅ Vite preview server running on {url}")

    all_passed = True
    measurements = {"categories": [], "model_rotations": [], "dock_icons": []}
    screenshot_count = 0

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", headless=True)

            # --- Test 1: Category Measurements Across Viewports ---
            for vp in VIEWPORTS:
                vp_name = vp["name"]
                print(f"\n📱 Viewport: {vp_name} ({vp['width']}x{vp['height']})")
                ctx = await browser.new_context(
                    viewport={"width": vp["width"], "height": vp["height"]},
                    is_mobile=vp["is_mobile"],
                    has_touch=True,
                    device_scale_factor=2,
                )
                page = await ctx.new_page()
                await page.goto(url, wait_until="networkidle")
                await page.wait_for_timeout(600)

                # Enter showroom
                cards = page.locator(".housing-plan-card")
                if await cards.count() > 0:
                    await cards.first.click()
                await page.wait_for_selector(".showroom-bottom-dock-nav", timeout=7000)
                await page.wait_for_timeout(400)

                # Ensure realscene mode
                if await page.locator(".realscene-mobile-stage").count() == 0:
                    toggle = page.locator(".view-toggle-btn").first
                    if await toggle.count() > 0:
                        await toggle.click()
                    await page.wait_for_selector(".realscene-mobile-stage", timeout=7000)
                    await page.wait_for_timeout(400)

                for app in APPLIANCES:
                    app_id = app["id"]
                    app_name = app["name"]
                    target_type = app["type"]
                    target_ratio = app["ratio"]

                    # Click appliance dock button
                    btn = page.locator(f".dock-item-btn:has-text('{app_name}')").first
                    if await btn.count() == 0:
                        btn = page.locator(f".dock-item-btn[aria-label*='{app_name}']").first
                    await btn.click()
                    await page.wait_for_timeout(400)

                    # Evaluate dimensions
                    geom = await page.evaluate("""() => {
                        const stage = document.querySelector('.realscene-mobile-stage');
                        const nukki = document.querySelector('.realscene-product-img');
                        if (!stage || !nukki) return null;
                        const sRect = stage.getBoundingClientRect();
                        const nRect = nukki.getBoundingClientRect();
                        return {
                            stageW: sRect.width,
                            stageH: sRect.height,
                            nukkiW: nRect.width,
                            nukkiH: nRect.height,
                            src: nukki.getAttribute('src') || nukki.src,
                        };
                    }""")

                    if not geom:
                        print(f"  ❌ [{app_id}] Failed to get element geometry")
                        all_passed = False
                        continue

                    bbox = get_bbox(geom["src"])
                    visible_w = geom["nukkiW"] * bbox["w"]
                    visible_h = geom["nukkiH"] * bbox["h"]

                    if target_type == "height":
                        target_px = geom["stageH"] * target_ratio
                        measured_px = visible_h
                    else:
                        target_px = geom["stageW"] * target_ratio
                        measured_px = visible_w

                    error_pct = abs(measured_px - target_px) / target_px * 100
                    passed = error_pct <= 6.0

                    # Take screenshots for at least 3 categories per viewport = 9 total
                    take_shot = app_id in ["purifier", "induction", "bidet", "mattress", "air", "massage"]
                    shot_path = ""
                    if take_shot and screenshot_count < 12:
                        shot_filename = f"shot_{vp['width']}_{app_id}.png"
                        shot_path = os.path.join(SHOTS_DIR, shot_filename)
                        await page.screenshot(path=shot_path)
                        screenshot_count += 1

                    row = {
                        "viewport": vp_name,
                        "category": app_id,
                        "name": app_name,
                        "type": target_type,
                        "ratio": target_ratio,
                        "target_px": round(target_px, 1),
                        "measured_px": round(measured_px, 1),
                        "error_pct": round(error_pct, 2),
                        "passed": passed,
                        "screenshot": shot_path,
                    }
                    measurements["categories"].append(row)

                    status = "✅ PASS" if passed else "❌ FAIL"
                    print(
                        f"  {status} [{app_id:10s}] target({target_type})={target_px:5.1f}px, "
                        f"measured={measured_px:5.1f}px, error={error_pct:4.2f}%"
                    )
                    if not passed:
                        all_passed = False

                await ctx.close()

            # --- Test 2: Model Rotation in Category (e.g. Purifier 3 models) ---
            print("\n🔄 Testing model rotation within category (Purifier)...")
            ctx = await browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True)
            page = await ctx.new_page()

            mock_products = [
                {
                    "id": "CHP-8210N",
                    "name": "아이콘 정수기 2",
                    "category": "정수기",
                    "sceneId": "kitchen",
                    "model": "CHP-8210N",
                    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-2eccf0bb/CHP-8210N_sl.full.webp",
                    "monthlyFee": 29900,
                    "positions": {"desktop": {"left": 50, "top": 50}, "tablet": {"left": 50, "top": 50}, "mobile": {"left": 50, "top": 50}},
                    "specs": ["냉온정수", "자가관리"],
                    "variants": [
                        {
                            "id": "v1",
                            "colorName": "실버",
                            "imageUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-2eccf0bb/CHP-8210N_sl.full.webp",
                            "modelCode": "CHP-8210N",
                        }
                    ],
                },
                {
                    "id": "CHP-5700R",
                    "name": "RO 직수 스탠드",
                    "category": "정수기",
                    "sceneId": "kitchen",
                    "model": "CHP-5700R",
                    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-cff6d970/CHP-5700R_c-11e4ce.full.webp",
                    "monthlyFee": 32900,
                    "positions": {"desktop": {"left": 50, "top": 50}, "tablet": {"left": 50, "top": 50}, "mobile": {"left": 50, "top": 50}},
                    "specs": ["RO필터", "스탠드"],
                    "variants": [
                        {
                            "id": "v2",
                            "colorName": "화이트",
                            "imageUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-cff6d970/CHP-5700R_c-11e4ce.full.webp",
                            "modelCode": "CHP-5700R",
                        }
                    ],
                },
                {
                    "id": "CHPI-620L",
                    "name": "아이스 스탠드 1.0",
                    "category": "정수기",
                    "sceneId": "kitchen",
                    "model": "CHPI-620L",
                    "image": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-c6c13fee/CHPI-620L_WHITEV2_c-11e4ce.full.webp",
                    "monthlyFee": 45900,
                    "positions": {"desktop": {"left": 50, "top": 50}, "tablet": {"left": 50, "top": 50}, "mobile": {"left": 50, "top": 50}},
                    "specs": ["얼음정수", "대용량"],
                    "variants": [
                        {
                            "id": "v3",
                            "colorName": "화이트",
                            "imageUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-c6c13fee/CHPI-620L_WHITEV2_c-11e4ce.full.webp",
                            "modelCode": "CHPI-620L",
                        }
                    ],
                },
            ]

            async def handle_trpc(route, request):
                req_url = request.url
                is_batch = "batch=1" in req_url
                path = req_url.split("?")[0].split("/api/trpc/")[-1]
                procedures = path.split(",")
                results = []
                for proc in procedures:
                    if "products.published" in proc:
                        val = mock_products
                    else:
                        val = []
                    results.append({"result": {"data": {"json": val}}})
                body = json.dumps(results if is_batch else results[0])
                await route.fulfill(status=200, content_type="application/json", body=body)

            page.on("pageerror", lambda err: print(f"  ⚠️ Browser JS error: {err}", flush=True))
            await page.route("**/api/trpc/**", handle_trpc)
            await page.goto(url, wait_until="networkidle")
            await page.wait_for_timeout(500)
            cards = page.locator(".housing-plan-card")
            if await cards.count() > 0:
                await cards.first.click()
            await page.wait_for_selector(".showroom-bottom-dock-nav", timeout=7000)

            # Ensure realscene mode
            if await page.locator(".realscene-mobile-stage").count() == 0:
                toggle = page.locator(".view-toggle-btn").first
                if await toggle.count() > 0:
                    await toggle.click()
                await page.wait_for_selector(".realscene-mobile-stage", timeout=7000)
                await page.wait_for_timeout(400)

            # Click purifier
            btn = page.locator(".dock-item-btn:has-text('정수기')").first
            if await btn.count() == 0:
                btn = page.locator(".dock-item-btn[aria-label*='정수기']").first
            if await btn.count() > 0:
                await btn.click()
                await page.wait_for_timeout(400)

            model_heights = []
            for i in range(3):
                # Open model lineup sheet
                open_btn = page.locator(".capsule-models-btn").first
                if await open_btn.count() == 0:
                    open_btn = page.locator(".capsule-info-toggle-btn").first
                await open_btn.click(force=True)
                await page.wait_for_selector(".mobile-model-sheet-container", timeout=7000)
                await page.wait_for_timeout(300)

                # Click i-th model in lineup
                model_cards = page.locator(".mobile-model-sheet-container button:has(img)")
                if await model_cards.count() > i:
                    await model_cards.nth(i).click()
                await page.wait_for_timeout(200)

                # Click apply
                apply_btn = page.locator(".sheet-apply-showroom-btn").first
                await apply_btn.scroll_into_view_if_needed()
                await apply_btn.click()
                await page.wait_for_selector(".mobile-model-sheet-container", state="detached", timeout=7000)
                await page.wait_for_timeout(400)

                geom = await page.evaluate("""() => {
                    const nukki = document.querySelector('.realscene-product-img');
                    if (!nukki) return null;
                    const r = nukki.getBoundingClientRect();
                    return { height: r.height, src: nukki.getAttribute('src') || nukki.src };
                }""")
                if geom:
                    bb = get_bbox(geom["src"])
                    ch = geom["height"] * bb["h"]
                    model_heights.append(ch)
                    print(f"  Model {i+1}: renderedH={geom['height']:.1f}px, bbox.h={bb['h']:.4f}, contentH={ch:.1f}px")

            if len(model_heights) >= 2:
                min_h, max_h = min(model_heights), max(model_heights)
                avg_h = sum(model_heights) / len(model_heights)
                rot_dev = (max_h - min_h) / avg_h * 100
                rot_pass = rot_dev <= 6.0
                status = "✅ PASS" if rot_pass else "❌ FAIL"
                print(f"  {status} Model rotation deviation: {rot_dev:.2f}% (max={max_h:.1f}, min={min_h:.1f}, limit=6.0%)")
                measurements["model_rotations"] = {
                    "heights": [round(h, 1) for h in model_heights],
                    "deviation_pct": round(rot_dev, 2),
                    "passed": rot_pass,
                }
                if not rot_pass:
                    all_passed = False

            # --- Test 3: Dock 8 Icons Content Height Deviation ---
            print("\n🎛️ Testing dock 8 icons content height deviation...")
            dock_geom = await page.evaluate("""() => {
                const items = Array.from(document.querySelectorAll('.dock-appliances-track .dock-item-btn'));
                return items.map(btn => {
                    const name = btn.querySelector('.dock-item-name')?.textContent || '';
                    const img = btn.querySelector('.dock-item-thumb img');
                    if (!img) return null;
                    const r = img.getBoundingClientRect();
                    return {
                        name,
                        src: img.getAttribute('src') || img.src,
                        height: r.height,
                        width: r.width,
                    };
                }).filter(Boolean);
            }""")

            dock_heights = []
            for item in dock_geom:
                bb = get_bbox(item["src"])
                ch = item["height"] * bb["h"]
                dock_heights.append({"name": item["name"], "content_height": round(ch, 1)})
                print(f"  Icon [{item['name']:8s}] renderedH={item['height']:.1f}px, bbox.h={bb['h']:.4f}, contentH={ch:.1f}px")

            ch_values = [d["content_height"] for d in dock_heights]
            if ch_values:
                min_dh, max_dh = min(ch_values), max(ch_values)
                avg_dh = sum(ch_values) / len(ch_values)
                dock_dev = (max_dh - min_dh) / avg_dh * 100
                dock_pass = dock_dev <= 15.0
                status = "✅ PASS" if dock_pass else "❌ FAIL"
                print(f"  {status} Dock icons height deviation: {dock_dev:.2f}% (limit=15.0%)")
                measurements["dock_icons"] = {
                    "items": dock_heights,
                    "deviation_pct": round(dock_dev, 2),
                    "passed": dock_pass,
                }
                if not dock_pass:
                    all_passed = False

            # Save screenshot of dock
            await page.screenshot(path=os.path.join(SHOTS_DIR, "shot_dock_overview.png"))
            screenshot_count += 1

            await ctx.close()
            await browser.close()

    finally:
        try:
            srv.terminate()
            subprocess.run(f"taskkill /F /T /PID {srv.pid}", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except Exception:
            pass

    with open(RESULTS_PATH, "w", encoding="utf-8") as f:
        json.dump(measurements, f, indent=2, ensure_ascii=False)

    total_shots = len([f for f in os.listdir(SHOTS_DIR) if f.endswith(".png")])
    print("\n" + "=" * 80)
    print(f"📸 Total Screenshots in {SHOTS_DIR}: {total_shots} files (minimum required: 9)")
    print(f"🏁 Final Result: {'ALL PASS 🎉' if all_passed else 'FAIL ❌'}")
    print("=" * 80)

    if total_shots < 9:
        print(f"❌ Error: Screenshot count {total_shots} < 9")
        sys.exit(1)

    if not all_passed:
        sys.exit(1)
    else:
        sys.exit(0)

if __name__ == "__main__":
    asyncio.run(run_uniform_gate())
