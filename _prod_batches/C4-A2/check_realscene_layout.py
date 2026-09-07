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

PORT = 4198

VIEWPORTS = [
    {"name": "mobile_375", "width": 375, "height": 812, "is_mobile": True},
    {"name": "tablet_desktop_1280", "width": 1280, "height": 800, "is_mobile": False},
    {"name": "desktop_1920", "width": 1920, "height": 1080, "is_mobile": False},
]

APPLIANCES = [
    {"id": "purifier", "label": "정수기", "floor_line": 0.78},
    {"id": "induction", "label": "인덕션", "floor_line": 0.66},
    {"id": "bidet", "label": "비데", "floor_line": 0.72},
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

async def run_checks():
    print("=" * 75, flush=True)
    print("[C4-A2] Realscene Landscape Background, Hint Deduplication & Grounding Gate", flush=True)
    print("=" * 75, flush=True)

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
        try:
            srv.kill()
        except Exception:
            pass
        sys.exit(1)

    print(f"✅ Vite preview server ready on {url}\n", flush=True)

    passed_count = 0
    total_count = len(VIEWPORTS) * len(APPLIANCES)
    all_passed = True

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", headless=True)

            for vp in VIEWPORTS:
                vw = vp["width"]
                vh = vp["height"]
                is_landscape = (vw >= vh)
                print(f">> Testing Viewport: {vw}x{vh} (landscape={is_landscape})", flush=True)

                for app in APPLIANCES:
                    app_id = app["id"]
                    app_label = app["label"]
                    floor_line = app["floor_line"]
                    test_id = f"{vw}x{vh}_{app_id}"

                    ctx = await browser.new_context(
                        viewport={"width": vw, "height": vh},
                        is_mobile=vp["is_mobile"],
                        has_touch=vp["is_mobile"],
                        device_scale_factor=2,
                    )
                    page = await ctx.new_page()

                    await page.goto(url, wait_until="networkidle")
                    await page.wait_for_timeout(400)

                    # Click housing card to enter showroom
                    cards = page.locator(".housing-plan-card")
                    if await cards.count() > 0:
                        await cards.first.click()

                    await page.wait_for_selector(".showroom-bottom-dock-nav, .dock-item-btn", timeout=6000)
                    await page.wait_for_timeout(300)

                    # Switch to realscene if in floorplan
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
                        await page.wait_for_timeout(300)

                    # Select target appliance in dock
                    btn = page.locator(f".dock-item-btn:has-text('{app_label}')").first
                    if await btn.count() == 0:
                        btn = page.locator(f".dock-item-btn[aria-label*='{app_label}']").first
                    await btn.click()

                    await page.wait_for_selector(".realscene-room-bg", timeout=6000)
                    await page.wait_for_selector(".realscene-product-img", timeout=6000)

                    # (b) Hint check: initially exactly 1 DOM element with "좌우: 가전 이동"
                    initial_hint_count = await page.evaluate("""() => {
                        const banners = Array.from(document.querySelectorAll('.showroom-hint-banner, .mobile-swipe-hint-pill')).filter(el => {
                            const text = el.textContent || '';
                            if (!text.includes('좌우: 가전 이동')) return false;
                            const style = window.getComputedStyle(el);
                            return style.display !== 'none' && style.visibility !== 'hidden' && parseFloat(style.opacity || '1') > 0.05;
                        });
                        return banners.length;
                    }""")

                    # Wait 4.1s to verify fade-out / unmount
                    await page.wait_for_timeout(4100)

                    # (b) After 4s: exactly 0 DOM elements visible
                    after_hint_count = await page.evaluate("""() => {
                        const banners = Array.from(document.querySelectorAll('.showroom-hint-banner, .mobile-swipe-hint-pill')).filter(el => {
                            const text = el.textContent || '';
                            if (!text.includes('좌우: 가전 이동')) return false;
                            const style = window.getComputedStyle(el);
                            return style.display !== 'none' && style.visibility !== 'hidden' && parseFloat(style.opacity || '1') > 0.05;
                        });
                        return banners.length;
                    }""")

                    ok_hint = (initial_hint_count == 1 and after_hint_count == 0)

                    # (a) Background layout & (c) FloorLine check
                    layout_data = await page.evaluate("""() => {
                        const stage = document.querySelector('.realscene-mobile-stage');
                        const frontBg = document.querySelector('.realscene-room-bg');
                        const blurBg = document.querySelector('.realscene-room-bg-blur');
                        const nukkiImg = document.querySelector('.realscene-product-img');
                        if (!stage || !frontBg || !nukkiImg) {
                            return { ok: false, error: 'Missing elements' };
                        }

                        const stageRect = stage.getBoundingClientRect();
                        const frontRect = frontBg.getBoundingClientRect();
                        const nukkiRect = nukkiImg.getBoundingClientRect();
                        const frontStyle = window.getComputedStyle(frontBg);

                        const floorY = nukkiRect.bottom - stageRect.top;
                        const floorRatio = floorY / stageRect.height;

                        return {
                            ok: true,
                            stageRect: { width: stageRect.width, height: stageRect.height },
                            frontRect: { width: frontRect.width, height: frontRect.height },
                            hasBlur: blurBg !== null,
                            frontObjectFit: frontStyle.objectFit,
                            floorRatio,
                        };
                    }""")

                    # (d) Save screenshot
                    shot_path = os.path.join(OUT_DIR, f"{test_id}.png")
                    await page.screenshot(path=shot_path)

                    if not layout_data.get("ok"):
                        print(f"  ❌ [{test_id}] Evaluation error: {layout_data.get('error')}", flush=True)
                        all_passed = False
                        await ctx.close()
                        continue

                    has_blur = layout_data["hasBlur"]
                    front_rect = layout_data["frontRect"]
                    stage_rect = layout_data["stageRect"]
                    front_fit = layout_data["frontObjectFit"]
                    floor_ratio = layout_data["floorRatio"]

                    # (a) Background verification
                    if is_landscape:
                        # Landscape: 2 layers (blur bg behind + front bg contain)
                        # Front bg displayed height >= stage height * 0.90, width <= stage width
                        ok_bg = (
                            has_blur and
                            front_rect["height"] >= (stage_rect["height"] * 0.90 - 1) and
                            front_rect["width"] <= (stage_rect["width"] + 1) and
                            front_fit == "contain"
                        )
                    else:
                        # Portrait: 1 layer cover, no blur
                        ok_bg = (
                            (not has_blur) and
                            front_fit == "cover"
                        )

                    # (c) FloorLine verification: ±3%
                    diff = abs(floor_ratio - floor_line)
                    ok_floor = (diff <= 0.03)

                    if ok_hint and ok_bg and ok_floor:
                        passed_count += 1
                        print(
                            f"  ✅ [{test_id}] hint({initial_hint_count}->{after_hint_count}) PASS, "
                            f"bg(landscape={is_landscape}, blur={has_blur}, fit={front_fit}, hRatio={front_rect['height']/stage_rect['height']:.2f}) PASS, "
                            f"floor({floor_ratio:.3f} vs {floor_line:.2f}, diff={diff:.3f}) PASS",
                            flush=True,
                        )
                    else:
                        all_passed = False
                        print(
                            f"  ❌ [{test_id}] FAIL: hintOk={ok_hint}(init={initial_hint_count}, after={after_hint_count}), "
                            f"bgOk={ok_bg}(blur={has_blur}, fit={front_fit}, hRatio={front_rect['height']/stage_rect['height']:.2f}), "
                            f"floorOk={ok_floor}(floor={floor_ratio:.3f}, target={floor_line:.2f}, diff={diff:.3f})",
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

    print("\n" + "=" * 75, flush=True)
    print(f"Gate Summary: {passed_count}/{total_count} passed", flush=True)
    print(f"Screenshots saved to: {OUT_DIR} ({passed_count} files)", flush=True)
    print("=" * 75, flush=True)

    if not all_passed or passed_count != total_count:
        sys.exit(1)
    else:
        print("🎉 [C4-A2] All checks PASSED!", flush=True)
        sys.exit(0)

if __name__ == "__main__":
    asyncio.run(run_checks())
