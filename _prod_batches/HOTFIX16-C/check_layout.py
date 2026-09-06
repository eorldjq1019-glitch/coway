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

def wait_for_server(url, timeout=20):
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

def is_inside(inner, outer, tolerance=10):
    return (
        inner["x"] >= outer["x"] - tolerance and
        inner["x"] + inner["width"] <= outer["x"] + outer["width"] + tolerance and
        inner["y"] >= outer["y"] - tolerance and
        inner["y"] + inner["height"] <= outer["y"] + outer["height"] + tolerance
    )

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(script_dir, "..", ".."))
    partners_dir = os.path.join(repo_root, "partners-recruiting")
    shots_dir = os.path.join(script_dir, "shots")
    os.makedirs(shots_dir, exist_ok=True)
    report_path = os.path.join(script_dir, "REPORT.md")

    port = 4179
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
    wheel_records = []
    screenshots_taken = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            # ==========================================
            # 1. Mobile 375x812 Tests
            # ==========================================
            print("[*] Running Mobile (375x812) layout check...")
            context_m = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True)
            page_m = context_m.new_page()
            page_m.goto(url, wait_until="networkidle")
            page_m.wait_for_timeout(300)

            # Check 1: Progress 0 Collision
            headline_rect = page_m.locator('[data-testid="hero-scroll-headline"]').bounding_box()
            cta_rect = page_m.locator('#hero-cta').bounding_box()
            expanded_headline = {
                "x": headline_rect["x"] - 8,
                "y": headline_rect["y"] - 8,
                "width": headline_rect["width"] + 16,
                "height": headline_rect["height"] + 16
            }

            for i in range(6):
                card_locator = page_m.locator(f'[data-testid="hero-scroll-card-{i}"]')
                card_rect = card_locator.bounding_box()
                if not card_rect:
                    errors.append(f"Mobile card {i} bounding box not found")
                    continue
                if rects_intersect(card_rect, expanded_headline):
                    errors.append(f"Mobile progress 0: Card {i} intersects with (headline rect + 8px). Card: {card_rect}, Headline: {expanded_headline}")
                if rects_intersect(card_rect, cta_rect):
                    errors.append(f"Mobile progress 0: Card {i} intersects with CTA rect. Card: {card_rect}, CTA: {cta_rect}")

            # Check 2: 8 Wheel Scrolls (250px each)
            print("[*] Running Mobile 8-step wheel scroll check...")
            for step in range(9): # step 0 to 8
                if step > 0:
                    page_m.mouse.wheel(0, 250)
                    page_m.wait_for_timeout(200)

                h_opacity = float(page_m.evaluate('el => window.getComputedStyle(el).opacity', page_m.locator('[data-testid="hero-scroll-headline"]').element_handle()))
                b_opacity = float(page_m.evaluate('el => window.getComputedStyle(el).opacity', page_m.locator('[data-testid="hero-scroll-board"]').element_handle()))
                w_opacity = float(page_m.evaluate('el => window.getComputedStyle(el).opacity', page_m.locator('[data-testid="hero-scroll-wallet"]').element_handle()))
                c0_rect = page_m.locator('[data-testid="hero-scroll-card-0"]').bounding_box()
                b_rect = page_m.locator('[data-testid="hero-scroll-board"]').bounding_box()
                scroll_y = page_m.evaluate('window.scrollY')
                amount_el = page_m.locator('#wallet .font-display')
                amount_txt = amount_el.text_content() if amount_el.count() > 0 else ""

                record = {
                    "step": step,
                    "scrollY": scroll_y,
                    "headlineOpacity": round(h_opacity, 3),
                    "boardOpacity": round(b_opacity, 3),
                    "walletOpacity": round(w_opacity, 3),
                    "card0Rect": {k: round(v, 1) for k, v in c0_rect.items()} if c0_rect else None,
                    "boardRect": {k: round(v, 1) for k, v in b_rect.items()} if b_rect else None,
                    "amountText": amount_txt.strip() if amount_txt else ""
                }
                wheel_records.append(record)

                # Validation A: When headline opacity drops below 0.9, card0 must be inside board
                if h_opacity < 0.9:
                    if not (c0_rect and b_rect and is_inside(c0_rect, b_rect, tolerance=15)):
                        errors.append(f"Step {step} (scrollY={scroll_y}): Headline opacity is {h_opacity} < 0.9, but Card 0 is NOT inside board rect. Card0: {c0_rect}, Board: {b_rect}")

                # Validation B: No semitransparent overlap (both < 0.5)
                if b_opacity > 0 and w_opacity > 0 and b_opacity < 0.5 and w_opacity < 0.5:
                    errors.append(f"Step {step} (scrollY={scroll_y}): Semitransparent overlap detected! Board opacity: {b_opacity}, Wallet opacity: {w_opacity}")

                # Validation C: After wallet opacity reaches 1.0, count up text must not be '0'
                if w_opacity >= 0.99:
                    cleaned_amount = amount_txt.strip()
                    if cleaned_amount == "0" or cleaned_amount == "0원":
                        errors.append(f"Step {step} (scrollY={scroll_y}): Wallet opacity is 1, but countup text is '{cleaned_amount}'")

            # Check 3: Screenshots for Mobile
            print("[*] Taking Mobile screenshots...")
            mobile_p_targets = [
                (0.0, "0"),
                (0.25, "0.25"),
                (0.40, "0.40"),
                (0.60, "0.60"),
                (0.75, "0.75"),
                (0.95, "0.95")
            ]
            max_scroll_m = 812 # 200vh (1624) - 100vh (812) = 812
            for p_val, p_str in mobile_p_targets:
                target_y = p_val * max_scroll_m
                page_m.evaluate(f"window.scrollTo(0, {target_y})")
                page_m.wait_for_timeout(250)
                shot_path = os.path.join(shots_dir, f"m375-p{p_str}.png")
                page_m.screenshot(path=shot_path)
                screenshots_taken.append(os.path.basename(shot_path))

            context_m.close()

            # ==========================================
            # 2. Desktop 1280x800 Tests
            # ==========================================
            print("[*] Running Desktop (1280x800) layout check...")
            context_d = browser.new_context(viewport={"width": 1280, "height": 800})
            page_d = context_d.new_page()
            page_d.goto(url, wait_until="networkidle")
            page_d.wait_for_timeout(300)

            # Check 1: Progress 0 Collision
            headline_rect_d = page_d.locator('[data-testid="hero-scroll-headline"]').bounding_box()
            cta_rect_d = page_d.locator('#hero-cta').bounding_box()
            expanded_headline_d = {
                "x": headline_rect_d["x"] - 8,
                "y": headline_rect_d["y"] - 8,
                "width": headline_rect_d["width"] + 16,
                "height": headline_rect_d["height"] + 16
            }

            for i in range(6):
                card_locator = page_d.locator(f'[data-testid="hero-scroll-card-{i}"]')
                card_rect = card_locator.bounding_box()
                if not card_rect:
                    errors.append(f"Desktop card {i} bounding box not found")
                    continue
                if rects_intersect(card_rect, expanded_headline_d):
                    errors.append(f"Desktop progress 0: Card {i} intersects with (headline rect + 8px). Card: {card_rect}, Headline: {expanded_headline_d}")
                if rects_intersect(card_rect, cta_rect_d):
                    errors.append(f"Desktop progress 0: Card {i} intersects with CTA rect. Card: {card_rect}, CTA: {cta_rect_d}")

            # Check 3: Screenshots for Desktop
            print("[*] Taking Desktop screenshots...")
            desktop_p_targets = [
                (0.0, "0"),
                (0.25, "0.25"),
                (0.75, "0.75")
            ]
            max_scroll_d = 800 # 200vh (1600) - 100vh (800) = 800
            for p_val, p_str in desktop_p_targets:
                target_y = p_val * max_scroll_d
                page_d.evaluate(f"window.scrollTo(0, {target_y})")
                page_d.wait_for_timeout(250)
                shot_path = os.path.join(shots_dir, f"d1280-p{p_str}.png")
                page_d.screenshot(path=shot_path)
                screenshots_taken.append(os.path.basename(shot_path))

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

    # ==========================================
    # Write REPORT.md
    # ==========================================
    is_success = len(errors) == 0
    report_content = f"""# HOTFIX16-C Layout Verification Report

- Status: {"PASS" if is_success else "FAIL"}
- Browser: Chromium (channel="chrome")
- Timestamp: {time.strftime('%Y-%m-%d %H:%M:%S')}
- Total Screenshots: {len(screenshots_taken)} / 9

## 1. Collision Check (Progress 0)
- Mobile 375x812: {"PASS" if not any("Mobile progress 0" in e for e in errors) else "FAIL"}
- Desktop 1280x800: {"PASS" if not any("Desktop progress 0" in e for e in errors) else "FAIL"}

## 2. Wheel Scroll Measurement JSON (Mobile 375x812, 8 Steps)
```json
{json.dumps(wheel_records, indent=2, ensure_ascii=False)}
```

## 3. Screenshots Generated
{chr(10).join(f"- `{s}`" for s in screenshots_taken)}

## 4. Errors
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
        print("All layout & motion assertions passed successfully!")
        sys.exit(0)

if __name__ == "__main__":
    main()
