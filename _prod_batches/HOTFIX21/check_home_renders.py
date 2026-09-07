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
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "customer-home"))
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
os.makedirs(OUT_DIR, exist_ok=True)

PORT = 4205

VIEWPORTS = [
    {"name": "375", "width": 375, "height": 812, "is_mobile": True, "has_touch": True},
    {"name": "1280", "width": 1280, "height": 800, "is_mobile": False, "has_touch": False},
]

MOCK_PRODUCTS = [
    {
        "id": "prod-purifier-1",
        "sceneId": "kitchen",
        "name": "아이콘 정수기 2",
        "category": "정수기",
        "model": "CP-7211N",
        "manufacturerModelNumber": "CP-7211N",
        "monthlyFee": None,
        "badge": "BEST",
        "image": "/assets/rooms/apt84/kitchen.webp",
        "specs": ["초소형 디자인", "100℃ 맞춤 온수"],
        "description": "콤팩트한 사이즈의 공간 절약형 정수기",
        "positions": {
            "desktop": {"left": 25, "top": 45},
            "mobile": {"left": 20, "top": 40}
        },
        "placementLabel": "주방 조리대",
        "size": "폭 18cm",
        "variants": [{"id": "v1", "modelCode": "CP-7211N-W", "colorName": "스노우 화이트", "thumbUrl": ""}],
        "sceneImages": {},
        "priceTable": None
    },
    {
        "id": "prod-air-1",
        "sceneId": "living",
        "name": "노블 공기청정기",
        "category": "공기청정기",
        "model": "AP-2021A",
        "manufacturerModelNumber": "AP-2021A",
        "monthlyFee": None,
        "badge": "NEW",
        "image": "/assets/rooms/apt84/living.webp",
        "specs": ["4면 입체 흡입", "에어클린 필터"],
        "description": "공간을 완성하는 프리미엄 타워형 디자인",
        "positions": {
            "desktop": {"left": 55, "top": 50},
            "mobile": {"left": 50, "top": 45}
        },
        "placementLabel": "거실 중앙",
        "size": "폭 32cm",
        "variants": [{"id": "v2", "modelCode": "AP-2021A-S", "colorName": "포슬린 화이트", "thumbUrl": ""}],
        "sceneImages": {},
        "priceTable": None
    },
    {
        "id": "prod-bidet-1",
        "sceneId": "bathroom",
        "name": "룰루 더블이지 비데",
        "category": "비데",
        "model": "BA-36",
        "manufacturerModelNumber": "BA-36",
        "monthlyFee": None,
        "badge": "인기",
        "image": "/assets/rooms/apt84/bathroom.webp",
        "specs": ["3단계 살균", "버블 클린"],
        "description": "매일 깨끗한 스마트 살균 비데",
        "positions": {
            "desktop": {"left": 75, "top": 55},
            "mobile": {"left": 70, "top": 50}
        },
        "placementLabel": "욕실",
        "size": "표준형",
        "variants": [{"id": "v3", "modelCode": "BA-36-W", "colorName": "클린 화이트", "thumbUrl": ""}],
        "sceneImages": {},
        "priceTable": None
    }
]

def get_mock_payload(url):
    path = url.split("/api/trpc/")[1].split("?")[0]
    procs = path.split(",")
    is_batch = "batch=1" in url or len(procs) > 1

    results = []
    for p in procs:
        if p == "products.published":
            results.append({"result": {"data": {"json": MOCK_PRODUCTS}}})
        elif p == "products.sceneOrders":
            results.append({"result": {"data": {"json": []}}})
        elif p == "systemConfigs.public":
            results.append({"result": {"data": {"json": []}}})
        elif p == "legal.get":
            results.append({"result": {"data": {"json": []}}})
        elif p == "featureFlags.publicFlags":
            results.append({"result": {"data": {"json": {}}}})
        elif p == "pricingRules.get":
            results.append({"result": {"data": {"json": None}}})
        else:
            results.append({"result": {"data": {"json": []}}})

    if is_batch:
        return json.dumps(results)
    return json.dumps(results[0])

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

async def run_checks():
    print("=" * 70, flush=True)
    print("🚀 [HOTFIX21] Home Screen Crash Regression Gate (check_home_renders.py)", flush=True)
    print("=" * 70, flush=True)

    cmd = f"npx.cmd vite preview --port {PORT} --strictPort" if sys.platform == "win32" else f"npx vite preview --port {PORT} --strictPort"
    srv = subprocess.Popen(
        cmd,
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        shell=True,
    )

    url = f"http://localhost:{PORT}/"
    if not wait_for_server(url):
        print(f"❌ Failed to connect to vite preview on {url}", flush=True)
        try:
            srv.kill()
        except Exception:
            pass
        sys.exit(1)

    print(f"✅ Vite preview server running on {url}\n", flush=True)
    all_passed = True

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", headless=True)

            for vp in VIEWPORTS:
                name = vp["name"]
                w, h = vp["width"], vp["height"]
                print(f"--- [Viewport: {name} ({w}x{h})] ---", flush=True)

                ctx = await browser.new_context(
                    viewport={"width": w, "height": h},
                    is_mobile=vp["is_mobile"],
                    has_touch=vp["has_touch"],
                    device_scale_factor=2,
                )

                console_errors = []
                page = await ctx.new_page()

                page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
                page.on("pageerror", lambda err: console_errors.append(str(err)))

                async def handle_trpc(route, request):
                    if "/api/trpc/" in request.url:
                        body = get_mock_payload(request.url)
                        await route.fulfill(status=200, content_type="application/json", body=body)
                    else:
                        await route.continue_()

                await page.route("**/api/trpc/**", handle_trpc)

                # 1. Load Home
                await page.goto(url, wait_until="networkidle")
                await page.wait_for_timeout(600)

                # Gate A: ErrorBoundary check
                boundary_count = await page.locator("text='문제가 발생했습니다'").count()
                if boundary_count > 0:
                    print(f"❌ [FAIL] ErrorBoundary rendered on viewport {name}!", flush=True)
                    all_passed = False
                else:
                    print(f"✅ [PASS] ErrorBoundary count: 0", flush=True)

                # Gate B: Console error check (filter harmless network 404 assets if any)
                js_errors = [e for e in console_errors if "Failed to load resource" not in e and "404" not in e and "favicon" not in e]
                if len(js_errors) > 0:
                    print(f"❌ [FAIL] Console JS errors on {name}: {js_errors}", flush=True)
                    all_passed = False
                else:
                    print(f"✅ [PASS] Console JS error count: 0", flush=True)

                # Gate C: Housing plan cards check
                chips = page.locator(".housing-plan-card")
                chip_count = await chips.count()
                if chip_count < 3:
                    print(f"❌ [FAIL] Housing chips count: {chip_count} (< 3)", flush=True)
                    all_passed = False
                else:
                    print(f"✅ [PASS] Housing chips rendered: {chip_count}", flush=True)

                # Screenshot 1: Home
                shot_home = os.path.join(OUT_DIR, f"home_{name}.png")
                await page.screenshot(path=shot_home)
                print(f"📸 Saved screenshot: {shot_home}", flush=True)

                # 2. Enter Showroom
                await chips.first.click()
                await page.wait_for_selector(".hybrid-1an-showroom-wrapper, .showroom-mobile-header", timeout=8000)
                await page.wait_for_timeout(500)

                # Switch to realscene if in floorplan
                toggle_btn = page.locator(".view-toggle-btn").first
                if await toggle_btn.count() > 0:
                    await toggle_btn.click()
                else:
                    pin = page.locator(".floorplan-pin, .scene-placed-product-badge").first
                    if await pin.count() > 0:
                        await pin.click()

                await page.wait_for_selector(".realscene-mobile-stage, .realscene", timeout=8000)
                await page.wait_for_timeout(600)

                # Gate D: Check 담기 카드 / capsule displays "가격 문의"
                capsule_price = page.locator(".capsule-price").first
                if await capsule_price.count() > 0:
                    price_text = (await capsule_price.text_content() or "").strip()
                    if "가격 문의" in price_text:
                        print(f"✅ [PASS] Realscene capsule price displays: '{price_text}'", flush=True)
                    else:
                        print(f"❌ [FAIL] Realscene capsule price expected '가격 문의', got: '{price_text}'", flush=True)
                        all_passed = False
                else:
                    inquiry_count = await page.locator("text='가격 문의'").count()
                    if inquiry_count > 0:
                        print(f"✅ [PASS] Found '가격 문의' text on realscene stage", flush=True)
                    else:
                        print(f"❌ [FAIL] '가격 문의' not found on realscene stage", flush=True)
                        all_passed = False

                # Screenshot 2: Realscene
                shot_realscene = os.path.join(OUT_DIR, f"realscene_{name}.png")
                await page.screenshot(path=shot_realscene)
                print(f"📸 Saved screenshot: {shot_realscene}\n", flush=True)

                await ctx.close()

            await browser.close()
    finally:
        try:
            srv.terminate()
            srv.kill()
        except Exception:
            pass

    # Verify all 4 screenshots exist
    shots = [f for f in os.listdir(OUT_DIR) if f.endswith(".png")]
    print(f"🎯 Total screenshots generated: {len(shots)} in {OUT_DIR}")
    if len(shots) < 4:
        print(f"❌ [FAIL] Expected at least 4 screenshots, found {len(shots)}", flush=True)
        all_passed = False

    if all_passed:
        print("🎉 [ALL GATES PASS] check_home_renders.py completed successfully!", flush=True)
        sys.exit(0)
    else:
        print("🚨 [GATE FAIL] One or more gates failed in check_home_renders.py", flush=True)
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(run_checks())
