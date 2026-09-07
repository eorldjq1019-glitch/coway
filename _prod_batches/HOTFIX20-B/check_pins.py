import asyncio
import json
import os
import subprocess
import sys
import time
from playwright.async_api import async_playwright

ROOT = r"C:/tmp/cw-wt17a/customer-home"
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
os.makedirs(OUT_DIR, exist_ok=True)

PORT = 4188
VIEWPORTS = [
    {"width": 375, "height": 812, "is_mobile": True, "has_touch": True},
    {"width": 683, "height": 1217, "is_mobile": True, "has_touch": True},
    {"width": 1024, "height": 768, "is_mobile": False, "has_touch": True},
]

HOUSING_PLANS = [
    {"id": "apt84", "card_index": 2, "name": "다인가구 (84a)"},
    {"id": "studio", "card_index": 0, "name": "1인가구 (studio)"},
    {"id": "tworoom", "card_index": 1, "name": "2인가구 (tworoom)"},
]

async def run_checks():
    results = {"gates": {}, "shots": []}
    all_passed = True

    # Launch vite preview
    srv = subprocess.Popen(
        ["npx.cmd", "vite", "preview", "--port", str(PORT), "--strictPort"],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        shell=True,
    )
    time.sleep(3)

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", headless=True)

            # 1. Floorplan checks across 3 housing types x 3 viewports
            for plan in HOUSING_PLANS:
                plan_id = plan["id"]
                results["gates"][plan_id] = {}

                for vp in VIEWPORTS:
                    w, h = vp["width"], vp["height"]
                    vp_key = f"{w}x{h}"

                    ctx = await browser.new_context(
                        viewport={"width": w, "height": h},
                        is_mobile=vp["is_mobile"],
                        has_touch=vp["has_touch"],
                        device_scale_factor=2,
                    )
                    page = await ctx.new_page()

                    try:
                        await page.goto(f"http://localhost:{PORT}/", wait_until="networkidle")
                        await page.wait_for_timeout(600)

                        cards = page.locator(".housing-plan-card")
                        card_cnt = await cards.count()
                        if card_cnt > plan["card_index"]:
                            await cards.nth(plan["card_index"]).click()
                        else:
                            await cards.first.click()

                        await page.wait_for_selector(".floorplan-view-container", timeout=6000)
                        await page.wait_for_timeout(600)

                        # Gate 1: scene-placed-product-img count == 0
                        product_img_count = await page.locator(".scene-placed-product-img").count()
                        gate_no_product_imgs = (product_img_count == 0)

                        # Gate 2: badge count == 4
                        badges = page.locator(".scene-placed-product-badge")
                        badge_count = await badges.count()
                        badge_texts = await badges.all_inner_texts()
                        badge_nums = [int(t.strip()) for t in badge_texts if t.strip().isdigit()]
                        gate_badge_count = (badge_count == 4 and len(badge_nums) == 4)

                        # Gate 3: badge rects inside img rect & stage top vs img top diff <= 8px
                        geom = await page.evaluate("""() => {
                            const stage = document.querySelector('.floorplan-stage');
                            const img = document.querySelector('.floorplan-img');
                            const badges = [...document.querySelectorAll('.scene-placed-product-badge')];
                            if (!stage || !img) return { valid: false };
                            const sRect = stage.getBoundingClientRect();
                            const iRect = img.getBoundingClientRect();
                            const topDiff = Math.abs(sRect.top - iRect.top);
                            const badgeChecks = badges.map(b => {
                                const r = b.getBoundingClientRect();
                                const inside = (
                                    r.left >= iRect.left - 2 &&
                                    r.right <= iRect.right + 2 &&
                                    r.top >= iRect.top - 2 &&
                                    r.bottom <= iRect.bottom + 2
                                );
                                return {
                                    inside,
                                    rect: { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }
                                };
                            });
                            return {
                                valid: true,
                                topDiff: Math.round(topDiff),
                                imgRect: { left: Math.round(iRect.left), right: Math.round(iRect.right), top: Math.round(iRect.top), bottom: Math.round(iRect.bottom) },
                                stageRect: { left: Math.round(sRect.left), right: Math.round(sRect.right), top: Math.round(sRect.top), bottom: Math.round(sRect.bottom) },
                                allInside: badgeChecks.every(c => c.inside),
                                badgeChecks
                            };
                        }""")

                        gate_top_band = geom.get("valid", False) and geom.get("topDiff", 999) <= 8
                        gate_all_inside = geom.get("valid", False) and geom.get("allInside", False)

                        passed = gate_no_product_imgs and gate_badge_count and gate_top_band and gate_all_inside
                        if not passed:
                            all_passed = False

                        results["gates"][plan_id][vp_key] = {
                            "pass": passed,
                            "no_product_imgs": gate_no_product_imgs,
                            "badge_count": badge_count,
                            "badge_nums": badge_nums,
                            "top_diff": geom.get("topDiff"),
                            "all_badges_inside": gate_all_inside,
                        }

                        # Save floorplan shots for apt84 across 3 viewports
                        if plan_id == "apt84":
                            shot_path = os.path.join(OUT_DIR, f"{w}-floorplan.png")
                            await page.screenshot(path=shot_path)
                            results["shots"].append(shot_path)

                    finally:
                        await ctx.close()

            # 2. Realscene view 3 categories & zoom test at 683 viewport
            ctx683 = await browser.new_context(
                viewport={"width": 683, "height": 1217},
                is_mobile=True,
                has_touch=True,
                device_scale_factor=2,
            )
            page683 = await ctx683.new_page()

            try:
                await page683.goto(f"http://localhost:{PORT}/", wait_until="networkidle")
                await page683.wait_for_timeout(600)
                cards = page683.locator(".housing-plan-card")
                await cards.nth(2).click()
                await page683.wait_for_selector(".floorplan-view-container", timeout=6000)
                await page683.wait_for_timeout(600)

                # Enter Realscene view
                view_toggle = page683.locator(".view-toggle-btn")
                if await view_toggle.count():
                    await view_toggle.first.click()
                else:
                    await page683.locator(".scene-placed-product-wrapper").first.click()

                await page683.wait_for_selector(".realscene-mobile-stage, .realscene", timeout=6000)
                await page683.wait_for_timeout(600)

                realscene_cats = [
                    {"id": "induction", "label": "인덕션", "shot_name": "683-realscene-induction.png"},
                    {"id": "purifier", "label": "정수기", "shot_name": "683-realscene-purifier.png"},
                    {"id": "mattress", "label": "매트리스", "shot_name": None},
                ]

                results["gates"]["realscene_categories"] = {}

                for cat in realscene_cats:
                    dock_btn = page683.locator(".dock-item-btn").filter(has_text=cat["label"])
                    if await dock_btn.count():
                        await dock_btn.first.click()
                        await page683.wait_for_timeout(500)

                    # Check image inside stage & height <= 60vh
                    cat_geom = await page683.evaluate("""() => {
                        const stage = document.querySelector('.realscene-mobile-stage') || document.querySelector('.realscene');
                        const img = document.querySelector('.realscene-product-img') || document.querySelector('.mobile-scene-bg-img');
                        if (!stage || !img) return { valid: false };
                        const sRect = stage.getBoundingClientRect();
                        const iRect = img.getBoundingClientRect();
                        const inside = (
                            iRect.left >= sRect.left - 2 &&
                            iRect.right <= sRect.right + 2 &&
                            iRect.top >= sRect.top - 2 &&
                            iRect.bottom <= sRect.bottom + 2
                        );
                        const vh60 = window.innerHeight * 0.60;
                        const heightOk = iRect.height <= vh60 + 5;
                        return {
                            valid: true,
                            inside,
                            heightOk,
                            heightPx: Math.round(iRect.height),
                            maxHeightPx: Math.round(vh60),
                        };
                    }""")

                    cat_pass = cat_geom.get("valid", False) and cat_geom.get("inside", False) and cat_geom.get("heightOk", False)
                    if not cat_pass:
                        all_passed = False

                    results["gates"]["realscene_categories"][cat["id"]] = {
                        "pass": cat_pass,
                        "geom": cat_geom,
                    }

                    if cat["shot_name"]:
                        shot_path = os.path.join(OUT_DIR, cat["shot_name"])
                        await page683.screenshot(path=shot_path)
                        results["shots"].append(shot_path)

                # 3. Pinch simulation (2 pointer events: distance 40 -> 120)
                pinch_scale = await page683.evaluate(r"""async () => {
                    const target = document.querySelector('.realscene-zoom-wrapper');
                    if (!target) return 1.0;
                    const rect = target.getBoundingClientRect();
                    const cx = rect.left + rect.width / 2;
                    const cy = rect.top + rect.height / 2;

                    target.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: cx - 20, clientY: cy, bubbles: true, cancelable: true }));
                    target.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, clientX: cx + 20, clientY: cy, bubbles: true, cancelable: true }));
                    target.dispatchEvent(new PointerEvent('pointermove', { pointerId: 2, clientX: cx + 100, clientY: cy, bubbles: true, cancelable: true }));

                    await new Promise((r) => setTimeout(r, 150));

                    const tr = target.style.transform;
                    const m = tr.match(/scale\(([^)]+)\)/);
                    return m ? parseFloat(m[1]) : 1.0;
                }""")

                gate_pinch = (pinch_scale > 1.0)
                if not gate_pinch:
                    all_passed = False

                # Screenshot zoomed state
                zoomed_shot = os.path.join(OUT_DIR, "683-realscene-zoomed.png")
                await page683.screenshot(path=zoomed_shot)
                results["shots"].append(zoomed_shot)

                # Click 1:1 reset button
                reset_btn = page683.locator(".realscene-zoom-reset-btn")
                if await reset_btn.count():
                    await reset_btn.first.click(force=True)
                    await page683.wait_for_timeout(200)

                reset_scale = await page683.evaluate(r"""() => {
                    const target = document.querySelector('.realscene-zoom-wrapper');
                    if (!target) return 1.0;
                    const tr = target.style.transform;
                    const m = tr.match(/scale\(([^)]+)\)/);
                    return m ? parseFloat(m[1]) : 1.0;
                }""")

                gate_1to1 = (reset_scale == 1.0)
                if not gate_1to1:
                    all_passed = False

                # Zoom via keydown '+' and test horizontal drag (title stays unchanged)
                await page683.evaluate("""() => {
                    const target = document.querySelector('.realscene-zoom-wrapper');
                    if (target) {
                        target.dispatchEvent(new KeyboardEvent('keydown', { key: '+', bubbles: true }));
                        target.dispatchEvent(new KeyboardEvent('keydown', { key: '+', bubbles: true }));
                    }
                }""")
                await page683.wait_for_timeout(200)

                title_el = page683.locator(".header-title-text")
                title_before = (await title_el.inner_text()).strip() if await title_el.count() else ""

                # Drag horizontally while zoomed
                await page683.evaluate("""() => {
                    const target = document.querySelector('.realscene-zoom-wrapper');
                    if (!target) return;
                    const rect = target.getBoundingClientRect();
                    const cx = rect.left + rect.width / 2;
                    const cy = rect.top + rect.height / 2;

                    target.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 10, clientX: cx, clientY: cy, bubbles: true }));
                    target.dispatchEvent(new PointerEvent('pointermove', { pointerId: 10, clientX: cx - 120, clientY: cy, bubbles: true }));
                    target.dispatchEvent(new PointerEvent('pointerup', { pointerId: 10, clientX: cx - 120, clientY: cy, bubbles: true }));
                }""")
                await page683.wait_for_timeout(300)

                title_after = (await title_el.inner_text()).strip() if await title_el.count() else ""
                gate_drag_blocked = (title_before == title_after and bool(title_before))
                if not gate_drag_blocked:
                    all_passed = False

                results["gates"]["zoom_interaction"] = {
                    "pass": gate_pinch and gate_1to1 and gate_drag_blocked,
                    "pinch_scale": pinch_scale,
                    "reset_scale": reset_scale,
                    "title_before": title_before,
                    "title_after": title_after,
                    "drag_blocked": gate_drag_blocked,
                }

            finally:
                await ctx683.close()

    finally:
        subprocess.call(["taskkill", "/F", "/T", "/PID", str(srv.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    results["all_passed"] = all_passed
    print(json.dumps(results, indent=2, ensure_ascii=False))

    if not all_passed:
        sys.exit(1)
    print("ALL HOTFIX20-B GATES PASSED")
    sys.exit(0)

if __name__ == "__main__":
    asyncio.run(run_checks())
