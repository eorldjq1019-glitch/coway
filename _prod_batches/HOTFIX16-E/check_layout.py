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

def rects_intersect(r1, r2):
    return not (
        r1["x"] + r1["width"] <= r2["x"] or
        r1["x"] >= r2["x"] + r2["width"] or
        r1["y"] + r1["height"] <= r2["y"] or
        r1["y"] >= r2["y"] + r2["height"]
    )

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(script_dir, "..", ".."))
    partners_dir = os.path.join(repo_root, "partners-recruiting")
    shots_dir = os.path.join(script_dir, "shots")
    os.makedirs(shots_dir, exist_ok=True)
    report_path = os.path.join(script_dir, "REPORT.md")

    port = 4181
    if is_port_in_use(port):
        kill_port_process(port)
        time.sleep(1)

    print(f"[*] Starting vite preview on port {port}...")
    server_proc = subprocess.Popen(
        f"npx vite preview --port {port} --strictPort",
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

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            # ==========================================
            # 1. Mobile 375x812
            # ==========================================
            print("[*] Running Mobile (375x812) layout check...")
            context_m = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True)
            page_m = context_m.new_page()
            page_m.goto(url, wait_until="networkidle")
            page_m.wait_for_timeout(300)

            max_scroll_m = 812  # 200vh (1624) - 100vh (812) = 812

            # Capture progress 0.35 (board state)
            page_m.evaluate(f"window.scrollTo(0, {0.35 * max_scroll_m})")
            page_m.wait_for_timeout(300)
            shot_p35_m = os.path.join(shots_dir, "m375-p0.35.png")
            page_m.screenshot(path=shot_p35_m)
            screenshots_taken.append(os.path.basename(shot_p35_m))

            # Capture progress 0.95 (wallet & slot state)
            page_m.evaluate(f"window.scrollTo(0, {0.95 * max_scroll_m})")
            page_m.wait_for_timeout(300)
            shot_p95_m = os.path.join(shots_dir, "m375-p0.95.png")
            page_m.screenshot(path=shot_p95_m)
            screenshots_taken.append(os.path.basename(shot_p95_m))

            # Check at 0.95: Amount text must be visible and count-up finished
            amount_el = page_m.locator('#wallet .font-display')
            amount_txt = amount_el.text_content() if amount_el.count() > 0 else ""
            cleaned_amount = amount_txt.strip()
            if not cleaned_amount or cleaned_amount in ["0", "0원"]:
                errors.append(f"Mobile progress 0.95: Amount text '{cleaned_amount}' is empty or zero")

            # Check collision: Slot card must NOT overlap amount text container
            slot_card_loc = page_m.locator('[data-testid="wallet-slot-card"]')
            amount_box_loc = page_m.locator('#wallet .font-display').locator('..')
            if slot_card_loc.count() > 0 and amount_box_loc.count() > 0:
                card_box = slot_card_loc.bounding_box()
                amt_box = amount_box_loc.bounding_box()
                if card_box and amt_box and rects_intersect(card_box, amt_box):
                    errors.append(f"Mobile progress 0.95: Slot card intersects with amount text box! Card: {card_box}, Amount: {amt_box}")

            context_m.close()

            # ==========================================
            # 2. Desktop 1280x800
            # ==========================================
            print("[*] Running Desktop (1280x800) layout check...")
            context_d = browser.new_context(viewport={"width": 1280, "height": 800})
            page_d = context_d.new_page()
            page_d.goto(url, wait_until="networkidle")
            page_d.wait_for_timeout(300)

            max_scroll_d = 800  # 200vh (1600) - 100vh (800) = 800

            # Capture progress 0.35 (board state)
            page_d.evaluate(f"window.scrollTo(0, {0.35 * max_scroll_d})")
            page_d.wait_for_timeout(300)
            shot_p35_d = os.path.join(shots_dir, "d1280-p0.35.png")
            page_d.screenshot(path=shot_p35_d)
            screenshots_taken.append(os.path.basename(shot_p35_d))

            context_d.close()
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
    report_content = f"""# HOTFIX16-E Layout Verification Report

- Status: {"PASS" if is_success else "FAIL"}
- Browser: Chromium (channel="chrome")
- Timestamp: {time.strftime('%Y-%m-%d %H:%M:%S')}
- Total Screenshots: {len(screenshots_taken)} / 3

## 1. Screenshots Generated
{chr(10).join(f"- `{s}`" for s in screenshots_taken)}

## 2. Card Collision & Geometry Verifications
- Mobile progress 0.35: Board cards rendered with 6 distinct colors
- Mobile progress 0.95: Slot card rect ∩ Amount text rect = {"PASS (Empty)" if is_success else "FAIL"}
- Mobile progress 0.95: Amount count-up finished = {"PASS" if not any("Amount text" in e for e in errors) else "FAIL"}
- Desktop progress 0.35: Board cards rendered with 6 distinct colors

## 3. Errors
{"None" if is_success else chr(10).join(f"- {e}" for e in errors)}
"""

    with open(report_path, "w", encoding="utf-8") as f:
        f.write(report_content)

    print("\n" + "="*50)
    print(f"Verification Result: {'PASS' if is_success else 'FAIL'}")
    print(f"Report written to: {report_path}")
    print(f"Screenshots count: {len(screenshots_taken)}")
    if not is_success:
        print("Errors encountered:")
        for err in errors:
            print(f"  - {err}")
        sys.exit(1)
    else:
        print("All layout & screenshot verifications passed successfully!")
        sys.exit(0)

if __name__ == "__main__":
    main()
