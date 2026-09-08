import os
import sys
import json
import time
import socket
import urllib.request
import subprocess
from playwright.sync_api import sync_playwright

def is_port_in_use(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex(('127.0.0.1', port)) == 0

def kill_port_process(port):
    try:
        out = subprocess.check_output(f'netstat -ano | findstr :{port}', shell=True).decode()
        for line in out.strip().split('\n'):
            parts = line.strip().split()
            if len(parts) >= 5 and f':{port}' in parts[1] and parts[3] == 'LISTENING':
                pid = parts[4]
                subprocess.call(f'taskkill /F /PID {pid}', shell=True)
    except Exception:
        pass

def wait_for_server(url, timeout=25):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(script_dir, "..", ".."))
    partners_dir = os.path.join(repo_root, "partners-recruiting")
    shots_dir = os.path.join(script_dir, "shots")
    os.makedirs(shots_dir, exist_ok=True)

    port = 4194
    if is_port_in_use(port):
        kill_port_process(port)
        time.sleep(1)

    print(f"[*] Starting vite preview on port {port}...")
    server_proc = subprocess.Popen(
        f"npx.cmd vite preview --port {port} --strictPort",
        cwd=partners_dir,
        shell=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE
    )

    base_url = f"http://127.0.0.1:{port}"
    if not wait_for_server(base_url, timeout=25):
        print(f"[FAIL] Server failed to start on {base_url}")
        server_proc.kill()
        sys.exit(1)

    print("[*] Server is up and ready.")

    errors = []
    console_errors = []
    normal_tops = {}
    screenshots_taken = 0

    def setup_page(page):
        def handle_console(msg):
            if msg.type == "error":
                t = msg.text
                if "Failed to load resource" in t or "net::ERR_" in t or "404" in t:
                    return
                console_errors.append(f"{t} ({msg.location})")
        page.on("console", handle_console)
        page.on("pageerror", lambda err: console_errors.append(str(err)))

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            # -----------------------------------------------------------
            # (a) 정상 상태: 진행률 0·0.3·0.5·0.7·1.0 연속 경로 검증 (375x812)
            # -----------------------------------------------------------
            print("\n[*] (a) Testing Normal State (375x812)...")
            ctx_normal = browser.new_context(viewport={"width": 375, "height": 812})
            page_normal = ctx_normal.new_page()
            setup_page(page_normal)

            page_normal.goto(f"{base_url}/", wait_until="networkidle")
            page_normal.wait_for_selector("[data-testid='hero-scroll-track']", timeout=10000)

            track_info = page_normal.evaluate("""() => {
                const track = document.querySelector("[data-testid='hero-scroll-track']");
                const rect = track.getBoundingClientRect();
                return { top: rect.top + window.scrollY, height: rect.height || track.offsetHeight };
            }""")
            track_top = track_info["top"]
            track_height = track_info["height"]
            vh = 812
            max_scroll = track_height - vh

            test_progs = [0.0, 0.3, 0.5, 0.7, 1.0]
            for prog in test_progs:
                scroll_y = int(round(track_top + prog * max_scroll))
                page_normal.evaluate(f"window.scrollTo(0, {scroll_y})")
                time.sleep(0.35)

                card_top = page_normal.evaluate("""() => {
                    const card = document.querySelector("[data-testid='hero-slot-card']");
                    return card ? card.getBoundingClientRect().top : null;
                }""")
                normal_tops[prog] = card_top
                print(f"  [Normal m375] prog={prog:.1f} scroll_y={scroll_y} -> card_top={card_top}")

                shot_path = os.path.join(shots_dir, f"m375_norm_p{prog:.1f}.png")
                page_normal.screenshot(path=shot_path)
                screenshots_taken += 1

            # Check continuity: rate per 0.01 <= 0.08 * vh + 2.0
            for i in range(1, len(test_progs)):
                p1, p2 = test_progs[i - 1], test_progs[i]
                t1, t2 = normal_tops[p1], normal_tops[p2]
                if t1 is not None and t2 is not None:
                    delta_p = p2 - p1
                    diff = abs(t2 - t1)
                    rate = diff / (delta_p * 100)
                    limit = 0.08 * vh + 2.0
                    if rate > limit:
                        msg = f"Normal continuity FAIL: {p1}->{p2} rate={rate:.1f} > limit={limit:.1f}"
                        errors.append(msg)
                        print(f"  [FAIL] {msg}")
                    else:
                        print(f"  [PASS] Normal continuity {p1}->{p2}: diff={diff:.1f}px, rate={rate:.1f} <= {limit:.1f}")

            # -----------------------------------------------------------
            # (b) dvh 미지원 시뮬레이션: CSS.supports 무력화
            # -----------------------------------------------------------
            print("\n[*] (b) Testing dvh unsupported simulation (375x812)...")
            ctx_nodvh = browser.new_context(viewport={"width": 375, "height": 812})
            ctx_nodvh.add_init_script("""
                const origSupports = CSS.supports;
                CSS.supports = function(...args) {
                    if (args[0] === 'height' && args[1] === '100dvh') return false;
                    if (typeof args[0] === 'string' && args[0].includes('100dvh')) return false;
                    return origSupports ? origSupports.apply(this, args) : false;
                };
            """)
            page_nodvh = ctx_nodvh.new_page()
            setup_page(page_nodvh)

            page_nodvh.goto(f"{base_url}/", wait_until="networkidle")
            page_nodvh.wait_for_selector("[data-testid='hero-scroll-track']", timeout=10000)

            sticky_h = page_nodvh.evaluate("""() => {
                const sticky = document.querySelector("[data-testid='hero-scroll-track'] .sticky") || document.querySelector("[data-testid='hero-scroll-track'] > div");
                return sticky ? sticky.getBoundingClientRect().height : 0;
            }""")
            print(f"  [No-dvh m375] sticky_height={sticky_h:.1f}px (vh={vh}px)")
            if sticky_h < 0.90 * vh:
                msg = f"dvh fallback FAIL: sticky height {sticky_h} < 0.90 * {vh}"
                errors.append(msg)
                print(f"  [FAIL] {msg}")
            else:
                print(f"  [PASS] dvh fallback: sticky container height {sticky_h:.1f}px >= 0.90 * {vh}")

            # Measure at 0.5 and 1.0 to ensure card moves
            nodvh_tops = {}
            for prog in [0.5, 1.0]:
                scroll_y = int(round(track_top + prog * max_scroll))
                page_nodvh.evaluate(f"window.scrollTo(0, {scroll_y})")
                time.sleep(0.35)
                c_top = page_nodvh.evaluate("""() => {
                    const card = document.querySelector("[data-testid='hero-slot-card']");
                    return card ? card.getBoundingClientRect().top : null;
                }""")
                nodvh_tops[prog] = c_top
                shot_path = os.path.join(shots_dir, f"m375_nodvh_p{prog:.1f}.png")
                page_nodvh.screenshot(path=shot_path)
                screenshots_taken += 1
                print(f"  [No-dvh m375] prog={prog:.1f} -> card_top={c_top}")

            if nodvh_tops[0.5] is not None and nodvh_tops[1.0] is not None:
                if nodvh_tops[0.5] == nodvh_tops[1.0]:
                    msg = "dvh fallback FAIL: card did not move between p=0.5 and p=1.0"
                    errors.append(msg)
                    print(f"  [FAIL] {msg}")
                else:
                    print(f"  [PASS] dvh fallback: card moves with progress ({nodvh_tops[0.5]} -> {nodvh_tops[1.0]})")

            # -----------------------------------------------------------
            # (c) useScroll 무력화 / fallback 시뮬레이션: data-force-fallback="1"
            # -----------------------------------------------------------
            print("\n[*] (c) Testing useScroll fallback simulation (data-force-fallback='1')...")
            ctx_fb = browser.new_context(viewport={"width": 375, "height": 812})
            page_fb = ctx_fb.new_page()
            setup_page(page_fb)

            page_fb.goto(f"{base_url}/", wait_until="networkidle")
            page_fb.wait_for_selector("[data-testid='hero-scroll-track']", timeout=10000)

            # Activate fallback via data-force-fallback
            page_fb.evaluate("""() => {
                const track = document.querySelector("[data-testid='hero-scroll-track']");
                track.setAttribute("data-force-fallback", "1");
            }""")
            time.sleep(0.1)

            fb_tops = {}
            for prog in test_progs:
                scroll_y = int(round(track_top + prog * max_scroll))
                page_fb.evaluate(f"window.scrollTo(0, {scroll_y})")
                time.sleep(0.35)

                c_top = page_fb.evaluate("""() => {
                    const card = document.querySelector("[data-testid='hero-slot-card']");
                    return card ? card.getBoundingClientRect().top : null;
                }""")
                fb_tops[prog] = c_top
                print(f"  [Fallback m375] prog={prog:.1f} -> card_top={c_top} (norm={normal_tops.get(prog)})")

                if prog in [0.3, 0.5, 1.0]:
                    shot_path = os.path.join(shots_dir, f"m375_fallback_p{prog:.1f}.png")
                    page_fb.screenshot(path=shot_path)
                    screenshots_taken += 1

                # Compare with (a) within +-40px
                norm_top = normal_tops.get(prog)
                if c_top is not None and norm_top is not None:
                    diff = abs(c_top - norm_top)
                    if diff > 40:
                        msg = f"Fallback card path mismatch at p={prog:.1f}: diff={diff}px > 40px"
                        errors.append(msg)
                        print(f"  [FAIL] {msg}")
                    else:
                        print(f"  [PASS] Fallback matches normal at p={prog:.1f}: diff={diff}px <= 40px")

            # -----------------------------------------------------------
            # (d) 진단 오버레이 (?diag=1 vs 일반)
            # -----------------------------------------------------------
            print("\n[*] (d) Testing HeroDiagOverlay (?diag=1 vs normal)...")
            # 1. With ?diag=1 on 375x812
            page_diag = browser.new_page(viewport={"width": 375, "height": 812})
            setup_page(page_diag)
            page_diag.goto(f"{base_url}/?diag=1", wait_until="networkidle")
            page_diag.wait_for_selector("[data-testid='hero-diag-overlay']", timeout=10000)

            diag_text = page_diag.evaluate("document.querySelector('[data-testid=hero-diag-overlay]').textContent")
            if "dvh" not in diag_text or "progress" not in diag_text:
                msg = f"Diag overlay missing expected text: {diag_text[:100]}"
                errors.append(msg)
                print(f"  [FAIL] {msg}")
            else:
                print("  [PASS] Diag overlay contains dvh and progress fields")

            shot_path = os.path.join(shots_dir, "m375_diag_overlay.png")
            page_diag.screenshot(path=shot_path)
            screenshots_taken += 1

            # 2. Without diag on 375x812
            page_nodiag = browser.new_page(viewport={"width": 375, "height": 812})
            setup_page(page_nodiag)
            page_nodiag.goto(f"{base_url}/", wait_until="networkidle")
            time.sleep(0.5)
            overlay_count = page_nodiag.locator("[data-testid='hero-diag-overlay']").count()
            if overlay_count != 0:
                msg = f"Normal URL has diag overlay ({overlay_count} elements)"
                errors.append(msg)
                print(f"  [FAIL] {msg}")
            else:
                print("  [PASS] Normal URL has 0 diag overlay elements")

            # -----------------------------------------------------------
            # (e) 데스크톱 뷰포트 (1280x800)
            # -----------------------------------------------------------
            print("\n[*] (e) Testing Desktop Viewport (1280x800)...")
            page_d1280 = browser.new_page(viewport={"width": 1280, "height": 800})
            setup_page(page_d1280)
            page_d1280.goto(f"{base_url}/", wait_until="networkidle")
            page_d1280.wait_for_selector("[data-testid='hero-scroll-track']", timeout=10000)

            # Scroll to 0.5
            page_d1280.evaluate("window.scrollTo(0, 400)")
            time.sleep(0.35)
            shot_path = os.path.join(shots_dir, "d1280_norm_p0.5.png")
            page_d1280.screenshot(path=shot_path)
            screenshots_taken += 1

            # Diag overlay on 1280
            page_d1280.goto(f"{base_url}/?diag=1", wait_until="networkidle")
            page_d1280.wait_for_selector("[data-testid='hero-diag-overlay']", timeout=10000)
            shot_path = os.path.join(shots_dir, "d1280_diag_overlay.png")
            page_d1280.screenshot(path=shot_path)
            screenshots_taken += 1

            browser.close()

    finally:
        print("\n[*] Terminating preview server...")
        kill_port_process(port)
        try:
            server_proc.kill()
        except Exception:
            pass

    # Save summary json
    summary = {
        "all_passed": len(errors) == 0 and len(console_errors) == 0,
        "errors": errors,
        "console_errors": console_errors,
        "screenshots_count": screenshots_taken,
        "normal_tops": normal_tops,
    }
    with open(os.path.join(script_dir, "gate_results.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)

    print("\n" + "=" * 50)
    print(f"Screenshots captured: {screenshots_taken} (minimum required: 12)")
    print(f"Console errors: {len(console_errors)}")
    print(f"Gate errors: {len(errors)}")
    print("=" * 50)

    if len(errors) > 0 or len(console_errors) > 0 or screenshots_taken < 12:
        print("\n[FAIL] Gate verification failed!")
        sys.exit(1)
    else:
        print("\n[PASS] All gate verifications passed successfully!")
        sys.exit(0)

if __name__ == "__main__":
    main()
