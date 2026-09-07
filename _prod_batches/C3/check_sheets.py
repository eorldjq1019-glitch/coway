import asyncio
import os
import subprocess
import sys
import time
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

PORT = 4195

VIEWPORTS = [
    {"width": 375, "height": 812, "name": "375"},
    {"width": 1005, "height": 1880, "name": "1005"},
]

async def switch_to_realscene(page):
    # If housing cards are present, enter first housing
    cards = page.locator(".housing-plan-card")
    if await cards.count() > 0:
        await cards.first.click()
        await page.wait_for_timeout(600)

    # Check if realscene is already active
    realscene = page.locator(".realscene-mobile-stage, .realscene")
    if await realscene.count() == 0:
        # Click view-toggle-btn in header
        toggle_btn = page.locator(".view-toggle-btn").first
        if await toggle_btn.count() > 0:
            await toggle_btn.click()
        else:
            # Fallback: click a pin on floorplan
            pin = page.locator(".scene-placed-product-badge, .floorplan-pin").first
            if await pin.count() > 0:
                await pin.click()

        await page.wait_for_selector(".realscene-mobile-stage, .realscene", timeout=8000)
        await page.wait_for_timeout(600)

async def run_checks():
    print("=" * 60, flush=True)
    print("[C3] Sheet Positioning & Realscene Verification (Playwright Chrome)", flush=True)
    print("=" * 60, flush=True)

    # Launch vite preview
    srv = subprocess.Popen(
        f"npx.cmd vite preview --port {PORT} --strictPort",
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        shell=True,
    )
    time.sleep(3)

    all_passed = True

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", headless=True)

            for vp in VIEWPORTS:
                w, h = vp["width"], vp["height"]
                vp_name = vp["name"]
                print(f"\n>> Testing Viewport {w}x{h}...", flush=True)

                ctx = await browser.new_context(
                    viewport={"width": w, "height": h},
                    is_mobile=True,
                    has_touch=True,
                    device_scale_factor=2,
                )
                page = await ctx.new_page()

                await page.goto(f"http://localhost:{PORT}/", wait_until="networkidle")
                await page.wait_for_timeout(600)

                await switch_to_realscene(page)

                # --- Test Lineup Sheet ---
                print(f"  [1] Open Lineup Sheet ({vp_name})...", flush=True)
                lineup_btn = page.locator(".capsule-models-btn").first
                await lineup_btn.click()
                await page.wait_for_selector(".mobile-product-model-sheet-container, [role='dialog']", timeout=6000)
                await page.wait_for_timeout(500)

                dialog = page.locator("[role='dialog']").first
                rect = await dialog.bounding_box()
                assert rect is not None, "Dialog bounding box must not be null"

                lineup_shot_path = os.path.join(OUT_DIR, f"{vp_name}-lineup-sheet.png")
                await page.screenshot(path=lineup_shot_path)
                print(f"  Saved screenshot: {lineup_shot_path}", flush=True)

                top_ok = rect["y"] < h
                bottom_ok = rect["y"] + rect["height"] <= h + 1.5
                print(f"     Lineup Sheet Rect: top={rect['y']:.1f}, h={rect['height']:.1f}, bottom={rect['y']+rect['height']:.1f} (viewport h={h})", flush=True)
                print(f"     top < innerHeight: {top_ok}, bottom <= innerHeight+1: {bottom_ok}", flush=True)

                if not (top_ok and bottom_ok):
                    print("  [FAIL] Lineup sheet outside viewport!", flush=True)
                    all_passed = False

                # Close Lineup Sheet via Escape
                await page.keyboard.press("Escape")
                await page.wait_for_timeout(500)
                body_locked = await page.evaluate("() => document.body.hasAttribute('data-scroll-locked')")
                print(f"     Escape closed, body data-scroll-locked removed: {not body_locked}", flush=True)
                if body_locked:
                    print("  [FAIL] body still has data-scroll-locked after Escape!", flush=True)
                    all_passed = False

                # --- Test Cart Sheet ---
                print(f"  [2] Open Cart Sheet ({vp_name})...", flush=True)
                cart_btn = page.locator(".dock-cart-lead-btn").first
                await cart_btn.click()
                await page.wait_for_selector(".mobile-cart-sheet-container, [role='dialog']", timeout=6000)
                await page.wait_for_timeout(500)

                dialog = page.locator("[role='dialog']").first
                rect = await dialog.bounding_box()
                assert rect is not None, "Dialog bounding box must not be null"

                cart_shot_path = os.path.join(OUT_DIR, f"{vp_name}-cart-sheet.png")
                await page.screenshot(path=cart_shot_path)
                print(f"  Saved screenshot: {cart_shot_path}", flush=True)

                top_ok = rect["y"] < h
                bottom_ok = rect["y"] + rect["height"] <= h + 1.5
                print(f"     Cart Sheet Rect: top={rect['y']:.1f}, h={rect['height']:.1f}, bottom={rect['y']+rect['height']:.1f} (viewport h={h})", flush=True)
                print(f"     top < innerHeight: {top_ok}, bottom <= innerHeight+1: {bottom_ok}", flush=True)

                if not (top_ok and bottom_ok):
                    print("  [FAIL] Cart sheet outside viewport!", flush=True)
                    all_passed = False

                # Close Cart Sheet via Escape
                await page.keyboard.press("Escape")
                await page.wait_for_timeout(500)
                body_locked = await page.evaluate("() => document.body.hasAttribute('data-scroll-locked')")
                print(f"     Escape closed, body data-scroll-locked removed: {not body_locked}", flush=True)
                if body_locked:
                    print("  [FAIL] body still has data-scroll-locked after Escape!", flush=True)
                    all_passed = False

                await ctx.close()

            # --- Viewport 683 checks (Ghost Label & Induction Image) ---
            print("\n>> Testing Viewport 683x1217 Realscene (Ghost Label & Induction Image)...", flush=True)
            ctx683 = await browser.new_context(
                viewport={"width": 683, "height": 1217},
                is_mobile=True,
                has_touch=True,
                device_scale_factor=2,
            )
            page683 = await ctx683.new_page()
            await page683.goto(f"http://localhost:{PORT}/", wait_until="networkidle")
            await page683.wait_for_timeout(600)

            await switch_to_realscene(page683)

            # Click Induction in dock
            induction_btn = page683.locator(".dock-item-btn").filter(has_text="인덕션").first
            if await induction_btn.count() > 0:
                await induction_btn.click()
                await page683.wait_for_timeout(800)

            # Gate: 0 .dock-item-label rects in top 200px
            ghost_label_count = await page683.evaluate("""() => {
                const labels = [...document.querySelectorAll('.dock-item-label, .dock-item-name')];
                return labels.filter(el => {
                    const r = el.getBoundingClientRect();
                    return r.top < 200 && r.height > 0 && r.width > 0;
                }).length;
            }""")
            print(f"  [3] Top 200px ghost label rect count: {ghost_label_count} (expected: 0)", flush=True)
            if ghost_label_count > 0:
                print("  [FAIL] Ghost dock label detected in top 200px!", flush=True)
                all_passed = False
            else:
                print("  [PASS] 0 ghost labels in top 200px", flush=True)

            # Gate: Induction image is not CUP-30KS
            img_src = await page683.evaluate("""() => {
                const img = document.querySelector('.realscene-product-img, .mobile-scene-bg-img');
                return img ? img.src : '';
            }""")
            print(f"  [4] Induction image src: {img_src}", flush=True)
            if "CUP-30KS" in img_src:
                print("  [FAIL] Induction image is CUP-30KS (water purifier box)!", flush=True)
                all_passed = False
            else:
                print("  [PASS] Genuine induction image rendered (CUP-30KS excluded)", flush=True)

            await ctx683.close()
            await browser.close()

    finally:
        try:
            subprocess.run(f"taskkill /F /T /PID {srv.pid}", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except Exception:
            pass

    print("\n" + "=" * 60, flush=True)
    if all_passed:
        print("[C3 check_sheets.py] ALL GATES PASSED (exit code 0)", flush=True)
        print("=" * 60, flush=True)
        sys.exit(0)
    else:
        print("[C3 check_sheets.py] SOME GATES FAILED (exit code 1)", flush=True)
        print("=" * 60, flush=True)
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(run_checks())