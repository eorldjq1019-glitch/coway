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

def sample_blue_pixels(crop):
    if crop.size == 0:
        return 0.0, 0
    r = crop[:, :, 0].astype(int)
    g = crop[:, :, 1].astype(int)
    b = crop[:, :, 2].astype(int)
    blue = (b > 120) & (b > r + 40) & (b > g + 10)
    return float(np.mean(blue)), int(np.sum(blue))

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
    gate_results = {
        "viewports": {},
        "all_passed": False,
        "headline_opacity_032": {}
    }

    viewports = [
        ("m375", {"width": 375, "height": 812}, True),
        ("t757", {"width": 757, "height": 900}, False),
        ("d1280", {"width": 1280, "height": 800}, False),
    ]

    progress_steps = [0.40, 0.50, 0.62, 0.70, 0.78, 1.0]

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            for vp_name, vp_size, is_mobile in viewports:
                print(f"\n[*] Testing Viewport {vp_name} ({vp_size['width']}x{vp_size['height']})...")
                context = browser.new_context(viewport=vp_size, is_mobile=is_mobile)
                page = context.new_page()
                page.goto(url, wait_until="networkidle")
                page.wait_for_timeout(400)

                # Check headline opacity at progress 0.32
                page.evaluate("""() => {
                    const track = document.querySelector('[data-testid="hero-scroll-track"]');
                    const maxScroll = track ? (track.offsetHeight - window.innerHeight) : (document.documentElement.scrollHeight - window.innerHeight);
                    window.scrollTo(0, track.offsetTop + 0.32 * maxScroll);
                }""")
                page.wait_for_timeout(300)
                headline_opacity = page.evaluate("""() => {
                    const el = document.querySelector('[data-testid="hero-scroll-headline"]');
                    return el ? parseFloat(window.getComputedStyle(el).opacity) : 1;
                }""")
                gate_results["headline_opacity_032"][vp_name] = headline_opacity
                if headline_opacity > 0.05:
                    msg = f"{vp_name}: headline opacity at 0.32 ({headline_opacity}) > 0.05"
                    errors.append(msg)
                    print(f"  [FAIL] {msg}")
                else:
                    print(f"  [PASS] {vp_name}: headline opacity at 0.32 is {headline_opacity} (<= 0.05)")

                vp_results = {}
                detected_card_tops = {}

                for prog in progress_steps:
                    page.evaluate(f"""() => {{
                        const track = document.querySelector('[data-testid="hero-scroll-track"]');
                        const maxScroll = track ? (track.offsetHeight - window.innerHeight) : (document.documentElement.scrollHeight - window.innerHeight);
                        window.scrollTo(0, track.offsetTop + {prog} * maxScroll);
                    }}""")
                    page.wait_for_timeout(300)

                    shot_name = f"{vp_name}-p{prog:.2f}.png"
                    shot_path = os.path.join(shots_dir, shot_name)
                    page.screenshot(path=shot_path)
                    screenshots_taken.append(shot_name)

                    layout_info = page.evaluate("""() => {
                        const board = document.querySelector('[data-testid="hero-scroll-board"]');
                        const wallet = document.querySelector('img[src*="wallet-front"]');
                        const card = document.querySelector('[data-testid="hero-slot-card"]');
                        const amount = document.querySelector('.top-\\\\[52\\\\%\\\\]');
                        const bR = board ? board.getBoundingClientRect() : null;
                        const wR = wallet ? wallet.getBoundingClientRect() : null;
                        const cR = card ? card.getBoundingClientRect() : null;
                        const aR = amount ? amount.getBoundingClientRect() : null;
                        return {
                            board: bR ? { left: bR.left, top: bR.top, width: bR.width, height: bR.height, bottom: bR.bottom } : null,
                            wallet: wR ? { left: wR.left, top: wR.top, width: wR.width, height: wR.height, bottom: wR.bottom } : null,
                            card: cR ? { left: cR.left, top: cR.top, width: cR.width, height: cR.height, bottom: cR.bottom } : null,
                            amount: aR ? { left: aR.left, top: aR.top, width: aR.width, height: aR.height, bottom: aR.bottom } : null,
                        };
                    }""")

                    pil_img = Image.open(shot_path).convert("RGB")
                    arr = np.array(pil_img)

                    card_box = layout_info["card"]
                    board_box = layout_info["board"]
                    wallet_box = layout_info["wallet"]
                    amount_box = layout_info["amount"]

                    step_data = {}

                    # Measure card blue pixels and detected top
                    if card_box:
                        cL = max(0, int(round(card_box["left"])))
                        cR = min(arr.shape[1], int(round(card_box["left"] + card_box["width"])))
                        cT = max(0, int(round(card_box["top"])))
                        cB = min(arr.shape[0], int(round(card_box["top"] + card_box["height"])))

                        card_crop = arr[cT:cB, cL:cR]
                        card_blue_ratio, card_blue_cnt = sample_blue_pixels(card_crop)
                        step_data["card_rect"] = card_box
                        step_data["card_blue_ratio"] = round(card_blue_ratio, 4)
                        step_data["card_blue_cnt"] = card_blue_cnt

                        # Find actual top edge of blue pixels in card crop
                        if card_blue_cnt > 20:
                            r = card_crop[:, :, 0].astype(int)
                            g = card_crop[:, :, 1].astype(int)
                            b = card_crop[:, :, 2].astype(int)
                            blue_mask = (b > 120) & (b > r + 40) & (b > g + 10)
                            ys, _ = np.where(blue_mask)
                            detected_top = cT + int(ys.min())
                            detected_card_tops[prog] = detected_top
                            step_data["detected_top"] = detected_top

                    # Gate 5(a): at 0.40, card blue pixels exist in 60px strip below board bottom
                    if prog == 0.40:
                        if board_box and card_box:
                            strip_top = int(round(board_box["bottom"]))
                            strip_bottom = strip_top + 60
                            cL = max(0, int(round(card_box["left"])))
                            cR = min(arr.shape[1], int(round(card_box["left"] + card_box["width"])))
                            strip_crop = arr[strip_top:strip_bottom, cL:cR]
                            strip_ratio, strip_cnt = sample_blue_pixels(strip_crop)
                            step_data["strip_60px_blue_ratio"] = round(strip_ratio, 4)
                            if strip_cnt < 20:
                                msg = f"{vp_name} p=0.40: Blue pixels not found in 60px strip below board ({strip_cnt} px)"
                                errors.append(msg)
                                print(f"  [FAIL] {msg}")
                            else:
                                print(f"  [PASS] {vp_name} p=0.40 Gate 5(a): Blue pixels present in 60px strip below board ({strip_ratio*100:.1f}%, {strip_cnt} px)")

                    # Gate 5(c): at 1.0, blue pixels in Region B >= 50% and intersection with amount rect == 0
                    if prog == 1.0:
                        if wallet_box and card_box:
                            W_t = wallet_box["top"]
                            W_h = wallet_box["height"]
                            c_h = card_box["height"]
                            cL = max(0, int(round(card_box["left"])))
                            cR = min(arr.shape[1], int(round(card_box["left"] + card_box["width"])))
                            slot_y = W_t + 0.28 * W_h
                            B_bottom = int(round(slot_y))
                            B_top = int(round(slot_y - 0.22 * c_h))

                            crop_B = arr[B_top:B_bottom, cL:cR]
                            ratio_B, blue_B, white_B = sample_region_pixels(crop_B)
                            step_data["region_B_ratio"] = round(ratio_B, 4)
                            step_data["region_B_blue_ratio"] = round(blue_B, 4)

                            if ratio_B < 0.50:
                                msg = f"{vp_name} p=1.0 Gate 5(c): Region B card ratio {ratio_B*100:.1f}% < 50%"
                                errors.append(msg)
                                print(f"  [FAIL] {msg}")
                            else:
                                print(f"  [PASS] {vp_name} p=1.0 Gate 5(c): Region B ratio = {ratio_B*100:.1f}% (>= 50%, blue={blue_B*100:.1f}%)")

                        # Check amount rect intersection
                        if amount_box:
                            aL = max(0, int(round(amount_box["left"])))
                            aR = min(arr.shape[1], int(round(amount_box["left"] + amount_box["width"])))
                            aT = max(0, int(round(amount_box["top"])))
                            aB = min(arr.shape[0], int(round(amount_box["top"] + amount_box["height"])))
                            crop_amount = arr[aT:aB, aL:aR]
                            amt_ratio, amt_cnt = sample_blue_pixels(crop_amount)
                            step_data["amount_blue_ratio"] = round(amt_ratio, 4)
                            step_data["amount_blue_cnt"] = amt_cnt

                            if amt_cnt > 0:
                                msg = f"{vp_name} p=1.0 Gate 5(c): Slot card intersects amount text rect ({amt_cnt} blue px)"
                                errors.append(msg)
                                print(f"  [FAIL] {msg}")
                            else:
                                print(f"  [PASS] {vp_name} p=1.0 Gate 5(c): Amount text rect blue pixels = 0 (0 intersection)")

                    vp_results[str(prog)] = step_data

                # Gate 5(b): for 0.50, 0.62, 0.70 top is monotonically increasing
                t50 = detected_card_tops.get(0.50)
                t62 = detected_card_tops.get(0.62)
                t70 = detected_card_tops.get(0.70)
                t78 = detected_card_tops.get(0.78)

                if t50 is not None and t62 is not None and t70 is not None:
                    is_monotonic = (t50 < t62) and (t62 < t70)
                    if t78 is not None:
                        is_monotonic = is_monotonic and (t70 <= t78)

                    if not is_monotonic:
                        msg = f"{vp_name} Gate 5(b): Card tops not monotonically increasing: 0.50({t50}), 0.62({t62}), 0.70({t70}), 0.78({t78})"
                        errors.append(msg)
                        print(f"  [FAIL] {msg}")
                    else:
                        print(f"  [PASS] {vp_name} Gate 5(b): Monotonically increasing card tops: 0.50({t50}px) < 0.62({t62}px) < 0.70({t70}px) <= 0.78({t78}px)")
                else:
                    msg = f"{vp_name} Gate 5(b): Could not detect card tops across 0.50({t50}), 0.62({t62}), 0.70({t70})"
                    errors.append(msg)
                    print(f"  [FAIL] {msg}")

                gate_results["viewports"][vp_name] = vp_results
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
        print(f"\n[PASS] All checks passed successfully! ({len(screenshots_taken)} screenshots taken)")
        sys.exit(0)

if __name__ == "__main__":
    main()
