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
    repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    partners_dir = os.path.join(repo_root, "partners-recruiting")
    shots_dir = os.path.join(os.path.dirname(__file__), "shots")
    os.makedirs(shots_dir, exist_ok=True)

    port = 4193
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
    screenshots = []

    viewports = [
        ("m375", {"width": 375, "height": 812}, True),
        ("d1280", {"width": 1280, "height": 800}, False),
    ]

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            for vp_name, vp_size, is_mobile in viewports:
                print(f"\n[*] Testing Viewport {vp_name} ({vp_size['width']}x{vp_size['height']})...")
                context = browser.new_context(viewport=vp_size, is_mobile=is_mobile)
                page = context.new_page()
                page.goto(url, wait_until="networkidle")
                page.wait_for_timeout(500)

                # 1. Scroll down
                page.evaluate("() => window.scrollTo(0, 800)")
                page.wait_for_timeout(500)
                scroll_y = page.evaluate("() => window.scrollY")
                print(f"  [{vp_name}] Scrolled down to: {scroll_y}px")
                if scroll_y < 100:
                    errors.append(f"{vp_name}: Failed to scroll down (scrollY={scroll_y})")

                shot_1 = f"{vp_name}_01_scrolled.png"
                page.screenshot(path=os.path.join(shots_dir, shot_1))
                screenshots.append(shot_1)

                # 2. Click Brand Logo Block
                brand_link = page.locator('a[aria-label="코웨이 파트너스 홈으로 이동"]')
                brand_link.click()
                page.wait_for_timeout(1200) # wait for smooth scroll

                scroll_y_after = page.evaluate("() => window.scrollY")
                print(f"  [{vp_name}] Clicked brand block -> scrollY: {scroll_y_after}px")
                if scroll_y_after != 0:
                    msg = f"{vp_name}: Brand click did not scroll to top! scrollY={scroll_y_after}"
                    errors.append(msg)
                    print(f"  [FAIL] {msg}")
                else:
                    print(f"  [PASS] {vp_name}: Brand click smoothly scrolled to top 0px!")

                shot_2 = f"{vp_name}_02_scrolled_to_top.png"
                page.screenshot(path=os.path.join(shots_dir, shot_2))
                screenshots.append(shot_2)

                # 3. Test route tab "파트너스란" click
                page.evaluate("() => window.scrollTo(0, 800)")
                page.wait_for_timeout(500)
                home_tab = page.locator('a[role="tab"]:has-text("파트너스란")')
                home_tab.click()
                page.wait_for_timeout(1200)

                scroll_y_tab = page.evaluate("() => window.scrollY")
                print(f"  [{vp_name}] Clicked '파트너스란' tab -> scrollY: {scroll_y_tab}px")
                if scroll_y_tab != 0:
                    msg = f"{vp_name}: Tab click did not scroll to top! scrollY={scroll_y_tab}"
                    errors.append(msg)
                    print(f"  [FAIL] {msg}")
                else:
                    print(f"  [PASS] {vp_name}: Tab click smoothly scrolled to top 0px!")

                shot_3 = f"{vp_name}_03_tab_scrolled_to_top.png"
                page.screenshot(path=os.path.join(shots_dir, shot_3))
                screenshots.append(shot_3)

                # 4. Navigate to /strength, click brand block
                page.goto(f"{url}strength", wait_until="networkidle")
                page.wait_for_timeout(500)
                brand_link = page.locator('a[aria-label="코웨이 파트너스 홈으로 이동"]')
                brand_link.click()
                page.wait_for_timeout(600)
                current_path = page.evaluate("() => window.location.pathname")
                print(f"  [{vp_name}] From /strength, clicked brand block -> pathname: {current_path}")
                if current_path != "/":
                    msg = f"{vp_name}: Brand click on /strength did not navigate to / (path={current_path})"
                    errors.append(msg)
                    print(f"  [FAIL] {msg}")
                else:
                    print(f"  [PASS] {vp_name}: Brand click on /strength navigated to /")

                shot_4 = f"{vp_name}_04_strength_navigated_home.png"
                page.screenshot(path=os.path.join(shots_dir, shot_4))
                screenshots.append(shot_4)

                context.close()

            browser.close()

    finally:
        print("\n[*] Terminating preview server...")
        try:
            kill_port_process(port)
            server_proc.terminate()
            server_proc.kill()
        except Exception:
            pass

    print("\n" + "="*50)
    print(f"Screenshots captured: {len(screenshots)}")
    for s in screenshots:
        print(f"  - {s}")
    print("="*50)

    if errors:
        print(f"\n[FAIL] {len(errors)} error(s):")
        for e in errors:
            print(f"  - {e}")
        sys.exit(1)
    else:
        print("\n[PASS] All real screenshot verifications passed successfully!")
        sys.exit(0)

if __name__ == "__main__":
    main()
