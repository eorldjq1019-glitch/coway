import asyncio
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

PORT = 4197

HOUSING_CONFIGS = [
    {
        "housing": "studio",
        "card_index": 0,
        "name": "1인가구 (studio)",
        "vp": {"width": 375, "height": 812, "is_mobile": True},
    },
    {
        "housing": "tworoom",
        "card_index": 1,
        "name": "2인가구 (tworoom)",
        "vp": {"width": 683, "height": 1217, "is_mobile": True},
    },
    {
        "housing": "apt84",
        "card_index": 2,
        "name": "다인가구 (apt84)",
        "vp": {"width": 1280, "height": 800, "is_mobile": False},
    },
]

APPLIANCES = [
    {"id": "purifier", "label": "정수기", "floor_line": 0.78},
    {"id": "air", "label": "공기청정기", "floor_line": 0.78},
    {"id": "induction", "label": "인덕션", "floor_line": 0.62},
    {"id": "bidet", "label": "비데", "floor_line": 0.70},
]

def wait_for_server(url, timeout=12):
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
    print("[C4-A] Realscene Background & FloorLine Verification Gate", flush=True)
    print("=" * 70, flush=True)

    srv = subprocess.Popen(
        f"npx.cmd vite preview --port {PORT} --strictPort",
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        shell=True,
    )

    url = f"http://localhost:{PORT}/"
    if not wait_for_server(url):
        print(f"❌ Failed to connect to vite preview on {url}", flush=True)
        srv.kill()
        sys.exit(1)

    print(f"✅ Vite preview server ready on {url}", flush=True)

    passed_count = 0
    total_count = len(HOUSING_CONFIGS) * len(APPLIANCES)
    all_passed = True

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", headless=True)

            for h_cfg in HOUSING_CONFIGS:
                housing = h_cfg["housing"]
                card_idx = h_cfg["card_index"]
                vp = h_cfg["vp"]

                print(f"\n>> Housing: {housing} ({h_cfg['name']}) | Viewport: {vp['width']}x{vp['height']}", flush=True)

                ctx = await browser.new_context(
                    viewport={"width": vp["width"], "height": vp["height"]},
                    is_mobile=vp["is_mobile"],
                    has_touch=True,
                    device_scale_factor=2,
                )
                page = await ctx.new_page()

                await page.goto(url, wait_until="networkidle")
                await page.wait_for_timeout(500)

                # Enter housing
                cards = page.locator(".housing-plan-card")
                if await cards.count() > card_idx:
                    await cards.nth(card_idx).click()
                else:
                    await cards.first.click()

                await page.wait_for_selector(".showroom-bottom-dock-nav, .dock-item-btn", timeout=6000)
                await page.wait_for_timeout(400)

                # Switch from floorplan to realscene mode if needed
                realscene_loc = page.locator(".realscene-mobile-stage, .realscene")
                if await realscene_loc.count() == 0:
                    toggle_btn = page.locator(".view-toggle-btn").first
                    if await toggle_btn.count() > 0:
                        await toggle_btn.click()
                    else:
                        pin = page.locator(".scene-placed-product-badge, .floorplan-pin").first
                        if await pin.count() > 0:
                            await pin.click()
                    await page.wait_for_selector(".realscene-mobile-stage, .realscene", timeout=6000)
                    await page.wait_for_timeout(400)

                for app in APPLIANCES:
                    app_id = app["id"]
                    app_label = app["label"]
                    floor_line = app["floor_line"]

                    # Click appliance button in dock
                    btn = page.locator(f".dock-item-btn:has-text('{app_label}')").first
                    if await btn.count() == 0:
                        btn = page.locator(f".dock-item-btn[aria-label*='{app_label}']").first
                    await btn.click()

                    await page.wait_for_selector(".realscene-mobile-stage, .realscene", timeout=6000)
                    await page.wait_for_selector(".realscene-room-bg", timeout=6000)
                    await page.wait_for_selector(".realscene-product-img", timeout=6000)
                    await page.wait_for_timeout(400)

                    # Evaluate geometry and styling
                    data = await page.evaluate("""() => {
                        const stage = document.querySelector('.realscene-mobile-stage');
                        const bgImg = document.querySelector('.realscene-room-bg');
                        const nukkiImg = document.querySelector('.realscene-product-img');
                        if (!stage || !bgImg || !nukkiImg) {
                            return { ok: false, error: 'Missing elements' };
                        }
                        const stageRect = stage.getBoundingClientRect();
                        const nukkiRect = nukkiImg.getBoundingClientRect();
                        const bgSrc = bgImg.getAttribute('src') || bgImg.src;
                        const naturalWidth = bgImg.naturalWidth;
                        const computedFilter = window.getComputedStyle(bgImg).filter || '';
                        const hasBlur = computedFilter.toLowerCase().includes('blur');

                        const isInside = (
                            nukkiRect.left >= stageRect.left - 4 &&
                            nukkiRect.right <= stageRect.right + 4 &&
                            nukkiRect.top >= stageRect.top - 4 &&
                            nukkiRect.bottom <= stageRect.bottom + 4
                        );

                        const floorY = nukkiRect.bottom - stageRect.top;
                        const floorRatio = floorY / stageRect.height;

                        return {
                            ok: true,
                            bgSrc,
                            naturalWidth,
                            computedFilter,
                            hasBlur,
                            isInside,
                            floorY,
                            floorRatio,
                            stageHeight: stageRect.height,
                            nukkiRect: {
                                left: Math.round(nukkiRect.left),
                                right: Math.round(nukkiRect.right),
                                top: Math.round(nukkiRect.top),
                                bottom: Math.round(nukkiRect.bottom),
                                width: Math.round(nukkiRect.width),
                                height: Math.round(nukkiRect.height),
                            },
                        };
                    }""")

                    test_id = f"{housing}-{app_id}"
                    shot_path = os.path.join(OUT_DIR, f"{test_id}.png")
                    await page.screenshot(path=shot_path)

                    if not data.get("ok"):
                        print(f"  ❌ [{test_id}] Evaluation failed: {data.get('error')}", flush=True)
                        all_passed = False
                        continue

                    bg_src = data["bgSrc"]
                    natural_width = data["naturalWidth"]
                    has_blur = data["hasBlur"]
                    is_inside = data["isInside"]
                    floor_ratio = data["floorRatio"]
                    diff = abs(floor_ratio - floor_line)

                    ok_bg = bg_src.startswith("/assets/rooms/")
                    ok_width = natural_width > 0
                    ok_no_blur = not has_blur
                    ok_inside = is_inside
                    ok_floor = diff <= 0.03

                    if ok_bg and ok_width and ok_no_blur and ok_inside and ok_floor:
                        passed_count += 1
                        print(
                            f"  ✅ [{test_id}] bg={bg_src} (natW={natural_width}), "
                            f"blur={has_blur}, inside={is_inside}, "
                            f"floor={floor_ratio:.3f} (target={floor_line:.2f}, diff={diff:.3f}) -> PASS",
                            flush=True,
                        )
                    else:
                        all_passed = False
                        print(
                            f"  ❌ [{test_id}] FAIL: bgOk={ok_bg} ({bg_src}), natW={natural_width}, "
                            f"noBlur={ok_no_blur}, inside={ok_inside}, "
                            f"floor={floor_ratio:.3f} vs {floor_line:.2f} (diff={diff:.3f})",
                            flush=True,
                        )

                await ctx.close()

            await browser.close()
    finally:
        try:
            srv.terminate()
            subprocess.run(f"taskkill /F /T /PID {srv.pid}", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except Exception:
            pass

    print("\n" + "=" * 70, flush=True)
    print(f"Gate Summary: {passed_count}/{total_count} passed", flush=True)
    print(f"Screenshots saved to: {OUT_DIR} ({passed_count} files)", flush=True)
    print("=" * 70, flush=True)

    if not all_passed or passed_count != total_count:
        sys.exit(1)
    else:
        print("🎉 [C4-A] All checks PASSED!", flush=True)
        sys.exit(0)

if __name__ == "__main__":
    asyncio.run(run_checks())
