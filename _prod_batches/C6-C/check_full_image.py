#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
C6-C: 실사 뷰 원본 화질(full.webp) 및 placeholder 언마운트 검증 게이트
- 375 DPR3 및 1280 뷰포트
- published 응답에 variants imageUrl(full) 포함
- 실사 뷰 4초 후 .realscene-product-img 1개, currentSrc .full.webp, naturalWidth >= 700
- 스크린샷 2장 저장 (_prod_batches/C6-C/shots/)
"""
import asyncio, io, json, os, subprocess, sys, time, urllib.request
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
        sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)
    except Exception:
        pass

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "customer-home"))
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
os.makedirs(OUT_DIR, exist_ok=True)
PORT = 4209

# 1600px full image & 320px thumb image
b_full = io.BytesIO()
im_f = Image.new("RGBA", (1600, 1600), (30, 80, 150, 255))
ImageDraw.Draw(im_f).rounded_rectangle([200, 100, 1400, 1500], radius=50, fill=(60, 140, 220, 255))
im_f.save(b_full, format="WEBP")
FULL_BYTES = b_full.getvalue()

b_thumb = io.BytesIO()
im_t = Image.new("RGBA", (320, 320), (30, 80, 150, 255))
ImageDraw.Draw(im_t).rounded_rectangle([40, 20, 280, 300], radius=10, fill=(60, 140, 220, 255))
im_t.save(b_thumb, format="WEBP")
THUMB_BYTES = b_thumb.getvalue()

MOCK_PRODUCTS = [
    {
        "id": "prod-purifier-1",
        "sceneId": "kitchen",
        "name": "아이콘 정수기 2",
        "category": "정수기",
        "model": "CHP-7211N",
        "manufacturerModelNumber": "CHP-7211N",
        "monthlyFee": 31900,
        "badge": "BEST",
        "image": "/assets/rooms/apt84/kitchen.webp",
        "specs": ["초소형", "100℃ 온수"],
        "description": "공간 절약형 정수기",
        "positions": {"desktop": {"left": 25, "top": 45}, "mobile": {"left": 20, "top": 40}},
        "placementLabel": "주방 조리대",
        "size": "폭 18cm",
        "variants": [
            {
                "id": "v-icon2-w",
                "modelCode": "CHP-7211N",
                "colorName": "화이트",
                "thumbUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-09841fd4/CHPI-7521L_gr.thumb.webp",
                "imageUrl": "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-09841fd4/CHPI-7521L_gr.full.webp",
            }
        ],
    }
]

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

def get_mock_payload(url):
    path = url.split("/api/trpc/")[1].split("?")[0]
    procs = path.split(",")
    is_batch = "batch=1" in url or len(procs) > 1
    results = []
    for p in procs:
        if "products.published" in p:
            results.append({"result": {"data": {"json": MOCK_PRODUCTS}}})
        else:
            results.append({"result": {"data": {"json": []}}})
    return json.dumps(results if is_batch else results[0])

async def run_checks():
    print("=" * 70, flush=True)
    print("🚀 [C6-C] Realscene Full Quality Image Verification Gate", flush=True)
    print("=" * 70, flush=True)

    cmd = f"npx.cmd vite preview --port {PORT} --strictPort" if sys.platform == "win32" else f"npx vite preview --port {PORT} --strictPort"
    srv = subprocess.Popen(cmd, cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, shell=True)
    url = f"http://localhost:{PORT}/"
    if not wait_for_server(url):
        print(f"❌ Server failed to start on {url}", flush=True)
        try: srv.kill()
        except Exception: pass
        sys.exit(1)

    all_passed = True
    viewports = [
        {"name": "375", "w": 375, "h": 812, "dpr": 3, "mobile": True, "touch": True},
        {"name": "1280", "w": 1280, "h": 800, "dpr": 1, "mobile": False, "touch": False},
    ]

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", headless=True)
            for vp in viewports:
                name = vp["name"]
                print(f"--- [Viewport: {name} (DPR {vp['dpr']})] ---", flush=True)
                ctx = await browser.new_context(
                    viewport={"width": vp["w"], "height": vp["h"]},
                    device_scale_factor=vp["dpr"],
                    is_mobile=vp["mobile"],
                    has_touch=vp["touch"],
                )
                page = await ctx.new_page()

                async def handle_route(route, req):
                    if "/api/trpc/" in req.url:
                        await route.fulfill(status=200, content_type="application/json", body=get_mock_payload(req.url))
                    elif ".full.webp" in req.url:
                        await route.fulfill(status=200, content_type="image/webp", body=FULL_BYTES)
                    elif ".thumb.webp" in req.url:
                        await route.fulfill(status=200, content_type="image/webp", body=THUMB_BYTES)
                    else:
                        await route.continue_()

                await page.route("**/*", handle_route)
                await page.goto(url, wait_until="networkidle")
                await page.wait_for_timeout(400)

                # Enter showroom
                cards = page.locator(".housing-plan-card")
                if await cards.count() > 0:
                    await cards.first.click()
                await page.wait_for_selector(".showroom-bottom-dock-nav, .hybrid-1an-showroom-wrapper", timeout=8000)
                await page.wait_for_timeout(300)

                # Switch to realscene if in floorplan
                if await page.locator(".realscene-mobile-stage, .realscene").count() == 0:
                    toggle = page.locator(".view-toggle-btn").first
                    if await toggle.count() > 0:
                        await toggle.click()
                await page.wait_for_selector(".realscene-mobile-stage, .realscene", timeout=8000)

                # Wait 4 seconds as required by PLAN.md
                print(f"⏳ Waiting 4s for full image load and placeholder unmount...", flush=True)
                await page.wait_for_timeout(4000)

                shot_path = os.path.join(OUT_DIR, f"realscene_{name}.png")
                await page.screenshot(path=shot_path)
                print(f"📸 Saved screenshot: {shot_path}", flush=True)

                eval_res = await page.evaluate("""() => {
                    const imgs = document.querySelectorAll('.realscene-product-img');
                    return {
                        count: imgs.length,
                        srcList: Array.from(imgs).map(img => img.currentSrc || img.src),
                        currentSrc: imgs[0] ? (imgs[0].currentSrc || imgs[0].src) : '',
                        naturalWidth: imgs[0] ? imgs[0].naturalWidth : 0
                    };
                }""")

                img_count = eval_res["count"]
                current_src = eval_res["currentSrc"]
                nat_w = eval_res["naturalWidth"]

                print(f"  Count of .realscene-product-img: {img_count}")
                print(f"  currentSrc: {current_src}")
                print(f"  naturalWidth: {nat_w}")

                # Gate 1: Exactly 1 .realscene-product-img element
                if img_count == 1:
                    print(f"  ✅ [PASS] .realscene-product-img count is 1 (placeholder unmounted)")
                else:
                    print(f"  ❌ [FAIL] .realscene-product-img count is {img_count} (expected 1, placeholder remaining)")
                    all_passed = False

                # Gate 2: currentSrc ends with or contains .full.webp
                if ".full.webp" in current_src:
                    print(f"  ✅ [PASS] currentSrc uses .full.webp")
                else:
                    print(f"  ❌ [FAIL] currentSrc is not .full.webp ({current_src})")
                    all_passed = False

                # Gate 3: naturalWidth >= 700
                if nat_w >= 700:
                    print(f"  ✅ [PASS] naturalWidth {nat_w} >= 700")
                else:
                    print(f"  ❌ [FAIL] naturalWidth {nat_w} < 700")
                    all_passed = False

                await ctx.close()
            await browser.close()
    finally:
        try: srv.kill()
        except Exception: pass

    shots = [f for f in os.listdir(OUT_DIR) if f.endswith(".png")]
    print(f"\n🎯 Total screenshots generated: {len(shots)} in {OUT_DIR}")
    if len(shots) < 2:
        print(f"❌ [FAIL] Expected at least 2 screenshots, found {len(shots)}")
        all_passed = False

    if all_passed:
        print("🎉 [ALL GATES PASS] check_full_image.py completed successfully!")
        sys.exit(0)
    else:
        print("🚨 [GATE FAIL] check_full_image.py failed!")
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(run_checks())
