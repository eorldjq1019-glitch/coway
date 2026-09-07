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

    port = 4185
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

    url = f"http://127.0.0.1:{port}/"
    if not wait_for_server(url, timeout=25):
        print(f"[FAIL] Server failed to start on {url}")
        server_proc.kill()
        sys.exit(1)

    print("[*] Server is up and ready.")

    errors = []
    screenshots_taken = []
    gate_results = {
        "viewports": {},
        "amount_rolling": {},
        "all_passed": False
    }

    viewports = [
        ("m375", {"width": 375, "height": 812}, True),
        ("d1280", {"width": 1280, "height": 800}, False),
        ("d1920", {"width": 1920, "height": 1080}, False),
    ]

    progress_steps = [0.68, 0.75, 0.95, 1.0]

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            for vp_name, vp_size, is_mobile in viewports:
                print(f"[*] Testing Viewport {vp_name} ({vp_size['width']}x{vp_size['height']})...")
                context = browser.new_context(viewport=vp_size, is_mobile=is_mobile)
                page = context.new_page()
                page.goto(url, wait_until="networkidle")
                page.wait_for_timeout(400)

                vp_results = {}

                for prog in progress_steps:
                    # Scroll to desired progress
                    page.evaluate(f"""() => {{
                        const track = document.querySelector('[data-testid="hero-scroll-track"]');
                        const maxScroll = track ? (track.offsetHeight - window.innerHeight) : (document.documentElement.scrollHeight - window.innerHeight);
                        window.scrollTo(0, {prog} * maxScroll);
                    }}""")
                    page.wait_for_timeout(350)

                    # Capture screenshot
                    shot_name = f"{vp_name}-p{prog}.png"
                    shot_path = os.path.join(shots_dir, shot_name)
                    page.screenshot(path=shot_path)
                    screenshots_taken.append(shot_name)

                    # Measure visible rect intersection
                    meas = page.evaluate("""() => {
                        const container = document.querySelector('[data-testid="wallet-slot-card"]');
                        const img = container ? container.querySelector('img[src*="wallet-slot-card"]') : null;
                        if (!container || !img) {
                            return { error: "Element not found" };
                        }
                        const cRect = container.getBoundingClientRect();
                        const iRect = img.getBoundingClientRect();
                        const top = Math.max(cRect.top, iRect.top);
                        const bottom = Math.min(cRect.bottom, iRect.bottom);
                        const left = Math.max(cRect.left, iRect.left);
                        const right = Math.min(cRect.right, iRect.right);
                        const visibleHeight = Math.max(0, bottom - top);
                        const visibleWidth = Math.max(0, right - left);
                        const cardHeight = iRect.height;
                        const visibleRatio = cardHeight > 0 ? (visibleHeight / cardHeight) : 0;
                        return {
                            visibleHeight,
                            visibleWidth,
                            cardHeight,
                            visibleRatio,
                            cRect: { top: cRect.top, bottom: cRect.bottom, height: cRect.height, width: cRect.width },
                            iRect: { top: iRect.top, bottom: iRect.bottom, height: iRect.height, width: iRect.width }
                        };
                    }""")

                    if "error" in meas:
                        errors.append(f"{vp_name} p={prog}: {meas['error']}")
                        continue

                    v_ratio = meas["visibleRatio"]
                    v_width = meas["visibleWidth"]

                    vp_results[str(prog)] = {
                        "visibleRatio": round(v_ratio, 4),
                        "visibleWidth": round(v_width, 2),
                        "visibleHeight": round(meas["visibleHeight"], 2),
                        "cardHeight": round(meas["cardHeight"], 2)
                    }

                    # Assertions
                    if v_width <= 0:
                        errors.append(f"{vp_name} p={prog}: visibleWidth <= 0 ({v_width})")

                    if prog == 0.68:
                        if v_ratio < 0.90:
                            errors.append(f"{vp_name} p=0.68: visibleRatio < 90% ({v_ratio * 100:.1f}%)")
                    elif prog in [0.95, 1.0]:
                        if not (0.18 <= v_ratio <= 0.26):
                            errors.append(f"{vp_name} p={prog}: visibleRatio not in 18~26% ({v_ratio * 100:.1f}%)")

                gate_results["viewports"][vp_name] = vp_results

                # Test amount rolling on desktop 1280 at progress 1.0
                if vp_name == "d1280":
                    print("[*] Testing amount transition rolling observation on d1280...")
                    page.evaluate("""() => {
                        const track = document.querySelector('[data-testid="hero-scroll-track"]');
                        const maxScroll = track ? (track.offsetHeight - window.innerHeight) : (document.documentElement.scrollHeight - window.innerHeight);
                        window.scrollTo(0, maxScroll);
                    }""")
                    page.wait_for_timeout(300)

                    next_btn = page.locator('button[aria-label="다음 시나리오"]')
                    if next_btn.count() > 0:
                        initial_amt = page.locator('#wallet .font-display').text_content() or ""
                        next_btn.click()
                        page.wait_for_timeout(100)  # 0.1s
                        amt_100ms = (page.locator('#wallet .font-display').text_content() or "").strip()
                        page.wait_for_timeout(600)  # total 0.7s
                        amt_700ms = (page.locator('#wallet .font-display').text_content() or "").strip()

                        gate_results["amount_rolling"] = {
                            "initial": initial_amt.strip(),
                            "at_100ms": amt_100ms,
                            "at_700ms": amt_700ms,
                            "different": amt_100ms != amt_700ms
                        }

                        if amt_100ms == amt_700ms:
                            errors.append(f"Amount rolling check failed: text at 0.1s ('{amt_100ms}') is identical to 0.7s ('{amt_700ms}')")
                    else:
                        errors.append("Next scenario button not found on d1280")

                context.close()

            browser.close()

    finally:
        print("[*] Terminating server...")
        try:
            kill_port_process(port)
            server_proc.terminate()
            server_proc.kill()
        except Exception:
            pass

    is_success = len(errors) == 0
    gate_results["all_passed"] = is_success
    gate_results["errors"] = errors
    gate_results["screenshots_count"] = len(screenshots_taken)

    raw_json = json.dumps(gate_results, indent=2, ensure_ascii=False)
    print("\n" + "="*50)
    print("RAW GATE JSON:")
    print(raw_json)
    print("="*50)

    if not is_success:
        print(f"\n[FAIL] {len(errors)} error(s) encountered:")
        for e in errors:
            print(f"  - {e}")
        sys.exit(1)
    else:
        print(f"\n[PASS] All checks passed successfully! ({len(screenshots_taken)} screenshots)")
        sys.exit(0)

if __name__ == "__main__":
    main()
