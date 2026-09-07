import os
import sys
import json
import time
import socket
import urllib.request
import subprocess
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import numpy as np
from scipy.ndimage import binary_dilation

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

def sample_region_pixels(crop):
    if crop.size == 0:
        return 0.0, 0.0, 0.0
    r = crop[:, :, 0].astype(int)
    g = crop[:, :, 1].astype(int)
    b = crop[:, :, 2].astype(int)

    # Blue card: B > 120 and B > R+40 and B > G+10
    blue = (b > 120) & (b > r + 40) & (b > g + 10)
    blue_ratio = float(np.mean(blue))

    # White logo: R,G,B > 225 inside / adjacent to the card
    # Only count white logo if blue card is present in the region
    if blue_ratio > 0.02:
        white_raw = (r > 225) & (g > 225) & (b > 225)
        dilated_blue = binary_dilation(blue, iterations=2)
        white_logo = white_raw & dilated_blue
    else:
        white_logo = np.zeros_like(blue, dtype=bool)

    card_pixels = blue | white_logo
    white_ratio = float(np.mean(white_logo))
    total_ratio = float(np.mean(card_pixels))
    return total_ratio, blue_ratio, white_ratio

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(script_dir, "..", ".."))
    partners_dir = os.path.join(repo_root, "partners-recruiting")
    shots_dir = os.path.join(script_dir, "shots")
    os.makedirs(shots_dir, exist_ok=True)

    port = 4192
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
    debug_shots_taken = []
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

    progress_steps = [0.68, 0.78, 0.95, 1.0]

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
                    # Scroll to desired progress (accounting for track offset)
                    page.evaluate(f"""() => {{
                        const track = document.querySelector('[data-testid="hero-scroll-track"]');
                        const maxScroll = track ? (track.offsetHeight - window.innerHeight) : (document.documentElement.scrollHeight - window.innerHeight);
                        const top = track ? track.offsetTop : 0;
                        window.scrollTo(0, top + {prog} * maxScroll);
                    }}""")
                    page.wait_for_timeout(400)

                    # Get wallet bounding rect
                    wallet_box = page.evaluate("""() => {
                        const img = document.querySelector('img[src*="wallet-front"]');
                        if (!img) return null;
                        const r = img.getBoundingClientRect();
                        return { left: r.left, top: r.top, width: r.width, height: r.height };
                    }""")

                    if not wallet_box:
                        errors.append(f"{vp_name} p={prog}: wallet-front img not found")
                        continue

                    # Capture raw screenshot
                    shot_name = f"{vp_name}-p{prog}.png"
                    shot_path = os.path.join(shots_dir, shot_name)
                    page.screenshot(path=shot_path)
                    screenshots_taken.append(shot_name)

                    # Open with PIL
                    pil_img = Image.open(shot_path).convert("RGB")
                    arr = np.array(pil_img)

                    W_l = wallet_box['left']
                    W_t = wallet_box['top']
                    W_w = wallet_box['width']
                    W_h = wallet_box['height']

                    card_l = int(round(W_l + 0.19 * W_w))
                    card_r = int(round(W_l + 0.81 * W_w))
                    card_h = 0.4834 * W_h

                    # Region A: above wallet top by 0~45% wallet height
                    A_top = int(round(max(0, W_t - 0.45 * W_h)))
                    A_bottom = int(round(W_t))

                    # Region B: above slot line (28% of wallet) by 0~22% card height
                    slot_y = W_t + 0.28 * W_h
                    B_bottom = int(round(slot_y))
                    B_top = int(round(slot_y - 0.22 * card_h))

                    crop_A = arr[A_top:A_bottom, card_l:card_r]
                    crop_B = arr[B_top:B_bottom, card_l:card_r]

                    ratio_A, blue_A, white_A = sample_region_pixels(crop_A)
                    ratio_B, blue_B, white_B = sample_region_pixels(crop_B)

                    # Draw debug image with red boxes around A and B
                    debug_img = pil_img.copy()
                    draw = ImageDraw.Draw(debug_img)
                    draw.rectangle([card_l, A_top, card_r, A_bottom], outline="red", width=2)
                    draw.rectangle([card_l, B_top, card_r, B_bottom], outline="lime", width=2)
                    debug_name = f"debug_{vp_name}-p{prog}.png"
                    debug_path = os.path.join(shots_dir, debug_name)
                    debug_img.save(debug_path)
                    debug_shots_taken.append(debug_name)

                    vp_results[str(prog)] = {
                        "ratio_A": round(ratio_A, 4),
                        "ratio_B": round(ratio_B, 4),
                        "blue_A": round(blue_A, 4),
                        "blue_B": round(blue_B, 4),
                    }

                    # Assertions per PLAN:
                    # p0.68에서 A의 카드 픽셀 비율 >= 35%
                    if prog == 0.68:
                        if ratio_A < 0.35:
                            msg = f"{vp_name} p=0.68: Region A card pixel ratio {ratio_A*100:.2f}% < 35%"
                            errors.append(msg)
                            print(f"  [FAIL] {msg}")
                        else:
                            print(f"  [PASS] {vp_name} p=0.68: Region A ratio = {ratio_A*100:.2f}% (>= 35%)")
                    # p0.95·1.0에서 B의 카드 픽셀 비율 >= 50%이고 A의 비율 <= 5%(카드가 내려갔음)
                    elif prog in [0.95, 1.0]:
                        if ratio_B < 0.50:
                            msg = f"{vp_name} p={prog}: Region B card pixel ratio {ratio_B*100:.2f}% < 50%"
                            errors.append(msg)
                            print(f"  [FAIL] {msg}")
                        elif ratio_A > 0.05:
                            msg = f"{vp_name} p={prog}: Region A card pixel ratio {ratio_A*100:.2f}% > 5% (card did not descend)"
                            errors.append(msg)
                            print(f"  [FAIL] {msg}")
                        else:
                            print(f"  [PASS] {vp_name} p={prog}: Region B ratio = {ratio_B*100:.2f}% (>= 50%), Region A ratio = {ratio_A*100:.2f}% (<= 5%)")
                    elif prog == 0.78:
                        print(f"  [INFO] {vp_name} p=0.78: Region A ratio = {ratio_A*100:.2f}%, Region B ratio = {ratio_B*100:.2f}%")

                gate_results["viewports"][vp_name] = vp_results

                # Amount rolling check on d1280
                if vp_name == "d1280":
                    print("[*] Testing amount transition rolling observation on d1280...")
                    page.evaluate("""() => {
                        const track = document.querySelector('[data-testid="hero-scroll-track"]');
                        const maxScroll = track ? (track.offsetHeight - window.innerHeight) : (document.documentElement.scrollHeight - window.innerHeight);
                        const top = track ? track.offsetTop : 0;
                        window.scrollTo(0, top + maxScroll);
                    }""")
                    page.wait_for_timeout(400)

                    next_btn = page.locator('button[aria-label="다음 시나리오"]')
                    if next_btn.count() > 0:
                        initial_amt = (page.locator('#wallet .font-display').text_content() or "").strip()
                        next_btn.click()
                        page.wait_for_timeout(100) # 0.1s
                        amt_100ms = (page.locator('#wallet .font-display').text_content() or "").strip()
                        page.wait_for_timeout(600) # total 0.7s
                        amt_700ms = (page.locator('#wallet .font-display').text_content() or "").strip()

                        gate_results["amount_rolling"] = {
                            "initial": initial_amt,
                            "at_100ms": amt_100ms,
                            "at_700ms": amt_700ms,
                            "different": amt_100ms != amt_700ms
                        }

                        if amt_100ms == amt_700ms:
                            msg = f"Amount rolling check failed: text at 0.1s ('{amt_100ms}') == 0.7s ('{amt_700ms}')"
                            errors.append(msg)
                            print(f"  [FAIL] {msg}")
                        else:
                            print(f"  [PASS] Amount rolling text changed: '{amt_100ms}' (0.1s) -> '{amt_700ms}' (0.7s)")
                    else:
                        errors.append("Next scenario button not found on d1280")

                context.close()

            browser.close()

    finally:
        print("[*] Terminating preview server...")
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
    gate_results["debug_screenshots_count"] = len(debug_shots_taken)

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
        print(f"\n[PASS] All checks passed successfully! ({len(screenshots_taken)} screenshots + {len(debug_shots_taken)} debug screenshots = {len(screenshots_taken) + len(debug_shots_taken)})")
        sys.exit(0)

if __name__ == "__main__":
    main()
