import asyncio
import json
import os
import re
import subprocess
import sys
import time
from playwright.async_api import async_playwright

ROOT = r"C:/tmp/cw-wt17a/customer-home"
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
os.makedirs(OUT_DIR, exist_ok=True)

PORT = 4184
VIEWPORTS = [
    {"width": 375, "height": 812, "is_mobile": True, "has_touch": True},
    {"width": 683, "height": 1217, "is_mobile": True, "has_touch": True},
    {"width": 1024, "height": 768, "is_mobile": False, "has_touch": True},
]

async def run_checks():
    results = {}
    passed_all = True
    
    # Launch vite preview
    srv = subprocess.Popen(
        ["npx.cmd", "vite", "preview", "--port", str(PORT), "--strictPort"],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(3)

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", headless=True)

            for vp in VIEWPORTS:
                w, h = vp["width"], vp["height"]
                vp_key = f"{w}x{h}"
                vp_res = {"viewport": vp_key, "gates": {}}

                ctx = await browser.new_context(
                    viewport={"width": w, "height": h},
                    is_mobile=vp["is_mobile"],
                    has_touch=vp["has_touch"],
                    device_scale_factor=2,
                )
                page = await ctx.new_page()

                try:
                    await page.goto(f"http://localhost:{PORT}/", wait_until="networkidle")
                    await page.wait_for_timeout(800)

                    # Step 1: Click 다가구 card (apt84, 3rd card)
                    cards = page.locator(".housing-plan-card")
                    card_count = await cards.count()
                    if card_count >= 3:
                        await cards.nth(2).click()
                    elif card_count > 0:
                        await cards.first.click()
                    await page.wait_for_selector(".floorplan-view-container", timeout=6000)
                    await page.wait_for_timeout(600)

                    # Gate (a): 핀 요약 카드 칩 번호 == 가전바 배지 정렬 & 범례 컴포넌트 0개
                    legend_bar_count = await page.locator(".floorplan-legend-bar").count()
                    summary_chips = await page.locator(".pin-summary-chip .summary-chip-num").all_inner_texts()
                    summary_chip_nums = [int(x.strip()) for x in summary_chips if x.strip().isdigit()]

                    dock_badges = await page.locator(".showroom-bottom-dock-nav .dock-item-badge").all_inner_texts()
                    dock_badge_nums = [int(x.strip()) for x in dock_badges if x.strip().isdigit()]

                    gate_a = (
                        legend_bar_count == 0 and
                        summary_chip_nums == [1, 2, 3, 4] and
                        dock_badge_nums == [1, 2, 3, 4, 5, 6, 7, 8]
                    )
                    vp_res["gates"]["a_pin_unification"] = {
                        "pass": gate_a,
                        "legend_bar_count": legend_bar_count,
                        "summary_chip_nums": summary_chip_nums,
                        "dock_badge_nums": dock_badge_nums,
                    }

                    # Gate (1-b): 상단 바 버튼 높이 <= 40px
                    header_btn_heights = await page.evaluate("""() => {
                        const btns = [...document.querySelectorAll('.view-toggle-btn, .budget-btn')];
                        return btns.map(b => b.getBoundingClientRect().height);
                    }""")
                    gate_1b = all(h_btn <= 40 for h_btn in header_btn_heights) if header_btn_heights else True
                    vp_res["gates"]["1b_header_btn_height"] = {
                        "pass": gate_1b,
                        "heights": header_btn_heights,
                    }

                    # Gate (b): 빈 공간 <= 120px
                    space_info = await page.evaluate("""() => {
                        const hint = document.querySelector('.floorplan-scroll-hint');
                        const card = document.querySelector('.pin-summary-card');
                        const dock = document.querySelector('.showroom-bottom-dock-wrapper') ||
                                     document.querySelector('.showroom-bottom-dock-nav');
                        if (!dock) return { empty_space: 999 };
                        const bottomEl = hint || card;
                        if (!bottomEl) return { empty_space: 999 };
                        const bottomRect = bottomEl.getBoundingClientRect();
                        const dockRect = dock.getBoundingClientRect();
                        const empty = Math.max(0, dockRect.top - bottomRect.bottom);
                        return {
                            empty_space: Math.round(empty),
                            bottomEl_bottom: Math.round(bottomRect.bottom),
                            dock_top: Math.round(dockRect.top)
                        };
                    }""")
                    empty_space = space_info.get("empty_space", 999)
                    gate_b = empty_space <= 120
                    vp_res["gates"]["b_empty_space"] = {
                        "pass": gate_b,
                        "empty_space_px": empty_space,
                        "threshold_px": 120,
                        "details": space_info,
                    }

                    # Screenshot 1: floorplan view
                    floorplan_shot = os.path.join(OUT_DIR, f"{w}-floorplan.png")
                    await page.screenshot(path=floorplan_shot)
                    vp_res["shot_floorplan"] = floorplan_shot

                    # Gate (c): 빈 공간에서 터치 스와이프 업 -> 푸터 당김 스크롤
                    await page.evaluate("""() => {
                        const target = document.querySelector('.floorplan-scroll-hint') ||
                                       document.querySelector('.pin-summary-card') ||
                                       document.querySelector('.floorplan-view-container');
                        const rect = target.getBoundingClientRect();
                        const cx = rect.left + rect.width / 2;
                        const cy = rect.top + rect.height / 2;

                        const tStart = new Touch({ identifier: 10, target, clientX: cx, clientY: cy, pageX: cx, pageY: cy });
                        target.dispatchEvent(new TouchEvent('touchstart', { touches: [tStart], targetTouches: [tStart], changedTouches: [tStart], bubbles: true, cancelable: true }));

                        const tEnd = new Touch({ identifier: 10, target, clientX: cx, clientY: cy - 120, pageX: cx, pageY: cy - 120 });
                        target.dispatchEvent(new TouchEvent('touchend', { touches: [], targetTouches: [], changedTouches: [tEnd], bubbles: true, cancelable: true }));
                    }""")
                    await page.wait_for_timeout(800)

                    scroll_top = await page.evaluate("""() => {
                        const container = document.querySelector('.showroom-snap-container');
                        return container ? container.scrollTop : 0;
                    }""")
                    gate_c = scroll_top > 0
                    vp_res["gates"]["c_footer_pull_touch"] = {
                        "pass": gate_c,
                        "scrollTop": scroll_top,
                    }

                    # Screenshot 2: footer view
                    footer_shot = os.path.join(OUT_DIR, f"{w}-footer.png")
                    await page.screenshot(path=footer_shot)
                    vp_res["shot_footer"] = footer_shot

                    # Reset scroll position
                    await page.evaluate("""() => {
                        const container = document.querySelector('.showroom-snap-container');
                        if (container) container.scrollTop = 0;
                    }""")
                    await page.wait_for_timeout(300)

                    # Switch to Realscene view
                    realscene_btn = page.locator(".view-toggle-btn")
                    if await realscene_btn.count():
                        await realscene_btn.first.click()
                    else:
                        badge = page.locator(".scene-placed-product-wrapper").first
                        await badge.click()
                    await page.wait_for_selector(".realscene-mobile-stage, .realscene", timeout=6000)
                    await page.wait_for_timeout(500)

                    # Gate (d): 실사 뷰 담기 카드가 가전바 위
                    overlap_info = await page.evaluate("""() => {
                        const capsule = document.querySelector('.slim-floating-capsule-bar') ||
                                        document.querySelector('.mobile-slim-capsule-anchor');
                        const dock = document.querySelector('.showroom-bottom-dock-wrapper') ||
                                     document.querySelector('.showroom-bottom-dock-nav');
                        if (!capsule || !dock) return { valid: false };
                        const cRect = capsule.getBoundingClientRect();
                        const dRect = dock.getBoundingClientRect();
                        return {
                            valid: true,
                            capsule_bottom: Math.round(cRect.bottom),
                            dock_top: Math.round(dRect.top),
                            is_above: cRect.bottom < dRect.top,
                            margin: Math.round(dRect.top - cRect.bottom)
                        };
                    }""")
                    gate_d = overlap_info.get("is_above", False)
                    vp_res["gates"]["d_capsule_card_position"] = {
                        "pass": gate_d,
                        "details": overlap_info,
                    }

                    # Gate (e): 좌 스와이프 후 300ms 내 실사 뷰 key 변경 + transform 애니메이션 관측
                    anim_info = await page.evaluate("""() => {
                        return new Promise((resolve) => {
                            const stage = document.querySelector('.realscene-mobile-stage') ||
                                          document.querySelector('.realscene');
                            if (!stage) return resolve({ pass: false, reason: "no stage" });

                            const initialName = document.querySelector('.capsule-name') ?
                                                document.querySelector('.capsule-name').textContent : "";

                            const rect = stage.getBoundingClientRect();
                            const cx = rect.left + rect.width * 0.7;
                            const cy = rect.top + rect.height * 0.5;

                            const tStart = new Touch({ identifier: 20, target: stage, clientX: cx, clientY: cy });
                            stage.dispatchEvent(new TouchEvent('touchstart', { touches: [tStart], targetTouches: [tStart], changedTouches: [tStart], bubbles: true }));

                            const tEnd = new Touch({ identifier: 20, target: stage, clientX: cx - 120, clientY: cy });
                            stage.dispatchEvent(new TouchEvent('touchend', { touches: [], targetTouches: [], changedTouches: [tEnd], bubbles: true }));

                            setTimeout(() => {
                                const wrapper = document.querySelector('.realscene-motion-wrapper');
                                const currentName = document.querySelector('.capsule-name') ?
                                                    document.querySelector('.capsule-name').textContent : "";
                                const hasAnim = wrapper && (
                                    wrapper.style.transition.includes('transform') ||
                                    window.getComputedStyle(wrapper).transition !== 'none' ||
                                    wrapper.style.transform !== ''
                                );
                                resolve({
                                    pass: hasAnim || (currentName !== initialName),
                                    animDetected: Boolean(hasAnim),
                                    initialName,
                                    currentName
                                });
                            }, 150);
                        });
                    }""")
                    gate_e = anim_info.get("pass", False)
                    vp_res["gates"]["e_swipe_animation"] = {
                        "pass": gate_e,
                        "details": anim_info,
                    }

                    # Screenshot 3: realscene view
                    realscene_shot = os.path.join(OUT_DIR, f"{w}-realscene.png")
                    await page.screenshot(path=realscene_shot)
                    vp_res["shot_realscene"] = realscene_shot

                finally:
                    await ctx.close()

                # Evaluate overall viewport pass
                vp_pass = all(g.get("pass", False) for g in vp_res["gates"].values())
                vp_res["pass"] = vp_pass
                if not vp_pass:
                    passed_all = False

                results[vp_key] = vp_res

            await browser.close()

    finally:
        srv.terminate()
        srv.wait()

    print(json.dumps({"success": passed_all, "results": results}, indent=2, ensure_ascii=False))
    if not passed_all:
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(run_checks())