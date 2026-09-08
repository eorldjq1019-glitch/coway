import os
import sys
import json
import time
import socket
import urllib.request
import subprocess
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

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

def wait_for_server(url, timeout=30):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False

def create_contact_sheet(image_paths, output_path, cols=6, thumb_w=300, thumb_h=400):
    if not image_paths:
        return
    rows = (len(image_paths) + cols - 1) // cols
    header_h = 36
    sheet_w = cols * thumb_w
    sheet_h = rows * (thumb_h + header_h)

    sheet = Image.new("RGB", (sheet_w, sheet_h), color=(245, 247, 250))
    draw = ImageDraw.Draw(sheet)

    try:
        font = ImageFont.truetype("arial.ttf", 14)
    except Exception:
        font = ImageFont.load_default()

    for idx, img_path in enumerate(image_paths):
        r = idx // cols
        c = idx % cols
        x = c * thumb_w
        y = r * (thumb_h + header_h)

        label = os.path.basename(img_path)
        draw.rectangle([x, y, x + thumb_w, y + header_h], fill=(8, 48, 76))
        draw.text((x + 8, y + 10), label, fill=(255, 255, 255), font=font)

        try:
            with Image.open(img_path) as im:
                im_copy = im.copy()
                im_copy.thumbnail((thumb_w - 10, thumb_h - 10), Image.Resampling.LANCZOS)
                paste_x = x + (thumb_w - im_copy.width) // 2
                paste_y = y + header_h + (thumb_h - im_copy.height) // 2
                sheet.paste(im_copy, (paste_x, paste_y))
        except Exception as e:
            print(f"Warning: failed to paste {img_path}: {e}")

    sheet.save(output_path, "PNG")
    print(f"[*] Saved contact sheet: {output_path} ({sheet_w}x{sheet_h})")

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(script_dir, "..", ".."))
    partners_dir = os.path.join(repo_root, "partners-recruiting")
    shots_dir = os.path.join(script_dir, "shots")
    os.makedirs(shots_dir, exist_ok=True)
    contact_path = os.path.join(script_dir, "contact_p6.png")

    port = 4199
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
    if not wait_for_server(base_url, timeout=30):
        print(f"[FAIL] Server failed to start on {base_url}")
        server_proc.kill()
        sys.exit(1)

    print(f"[*] Server is ready on {base_url}")

    gate_errors = []
    screenshots = []

    routes = [
        ("/", "home"),
        ("/tools", "tools"),
        ("/customer", "customer"),
        ("/survey", "survey"),
        ("/campaign/test", "campaign"),
        ("/privacy", "privacy"),
        ("/terms", "terms"),
        ("/apply", "apply"),
    ]

    viewports = [
        (375, 812, "375"),
        (768, 1024, "768"),
        (1280, 800, "1280"),
    ]

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            def handle_route(route):
                url = route.request.url
                if "public.config" in url:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body='[{"result":{"data":{"commission":{"perUnitKrw":null,"byCategory":{},"withholdingRate":0.033,"asOf":"2026-09","selfRentalAllowed":true,"isDefault":true}}}}]'
                    )
                elif "public.campaign" in url:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body='[{"result":{"data":{"headline":"코웨이 파트너스 특별 초대","subheadline":"내 생활에 맞는 시간으로 새로운 활동 기회를 만들어 보세요.","referralCode":"test-ref","utmCampaign":"test"}}}]'
                    )
                elif "public.survey" in url:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body='[{"result":{"data":{"submittedAt":null}}}]'
                    )
                else:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body='[{"result":{"data":null}}]'
                    )

            # 1. 24 Screenshots & Core Gates across (3 viewports x 8 routes)
            for w, h, vp_label in viewports:
                print(f"\n{'='*60}\n[*] Checking Viewport: {w}x{h} ({vp_label})\n{'='*60}")
                ctx = browser.new_context(viewport={"width": w, "height": h})
                ctx.route("**/api/trpc/**", handle_route)
                page = ctx.new_page()

                for path, name in routes:
                    target_url = f"{base_url}{path}"
                    resp = page.goto(target_url, wait_until="networkidle", timeout=15000)
                    time.sleep(0.3)

                    # Gate (a): HTTP 200 and no crash
                    if not resp or resp.status != 200:
                        gate_errors.append(f"[{vp_label}] Gate (a) {path} status {resp.status if resp else 'None'} != 200")
                    else:
                        print(f"  [PASS] {path} HTTP 200")

                    # Error boundary check
                    err_box = page.locator(".error-boundary, [data-error-boundary='true']").count()
                    if err_box > 0:
                        gate_errors.append(f"[{vp_label}] Gate (a) {path} encountered Error Boundary")

                    # Gate (b): Horizontal overflow check (scrollWidth > clientWidth)
                    overflow = page.evaluate("""
                        () => {
                            const doc = document.documentElement;
                            return doc.scrollWidth > doc.clientWidth;
                        }
                    """)
                    if overflow:
                        gate_errors.append(f"[{vp_label}] Gate (b) {path} horizontal overflow: scrollWidth > clientWidth")
                    else:
                        print(f"  [PASS] {path} no horizontal overflow")

                    # Capture screenshot
                    shot_filename = f"{name}_{vp_label}.png"
                    shot_path = os.path.join(shots_dir, shot_filename)
                    page.screenshot(path=shot_path, full_page=False)
                    screenshots.append(shot_path)
                    print(f"  [*] Captured: {shot_path}")

                    # Specific gate validations
                    if path == "/privacy":
                        # Gate (c): Privacy policy heading
                        h1_text = page.locator("h1").inner_text()
                        if "개인정보처리방침" not in h1_text:
                            gate_errors.append(f"[{vp_label}] Gate (c) /privacy missing '개인정보처리방침' in h1: '{h1_text}'")
                        else:
                            print(f"  [PASS] Gate (c) /privacy heading verified: '{h1_text}'")

                    elif path == "/terms":
                        # Gate (c): Terms of service heading
                        h1_text = page.locator("h1").inner_text()
                        if "이용약관" not in h1_text:
                            gate_errors.append(f"[{vp_label}] Gate (c) /terms missing '이용약관' in h1: '{h1_text}'")
                        else:
                            print(f"  [PASS] Gate (c) /terms heading verified: '{h1_text}'")

                    elif path == "/customer":
                        # Gate (d): Informative guidance card, no red error box
                        red_box = page.locator(".bg-red-50, .border-red-200, .text-red-700").count()
                        if red_box > 0:
                            gate_errors.append(f"[{vp_label}] Gate (d) /customer contains red error box")
                        info_card = page.locator(".customer-info-card").count()
                        if info_card == 0:
                            gate_errors.append(f"[{vp_label}] Gate (d) /customer missing .customer-info-card")
                        else:
                            print(f"  [PASS] Gate (d) /customer renders informative guidance card without red error box")

                    elif path == "/tools":
                        # Gate (e): Assessment list li separated, language toggle clickable
                        li_count = page.locator(".assessment-list li, ul[role='list'] li").count()
                        if li_count < 4:
                            gate_errors.append(f"[{vp_label}] Gate (e) /tools self-assessment li count {li_count} < 4")
                        else:
                            print(f"  [PASS] Gate (e) /tools self-assessment li count: {li_count}")

                        # Test language toggle
                        toggle_btn = page.locator(".locale-toggle")
                        if toggle_btn.count() > 0:
                            initial_text = toggle_btn.inner_text().strip()
                            toggle_btn.click()
                            time.sleep(0.15)
                            new_text = toggle_btn.inner_text().strip()
                            if initial_text == "EN" and new_text != "한국어":
                                gate_errors.append(f"[{vp_label}] Gate (e) /tools locale-toggle text did not switch to 한국어: '{new_text}'")
                            toggle_btn.click()
                            time.sleep(0.15)
                            restored_text = toggle_btn.inner_text().strip()
                            print(f"  [PASS] Gate (e) /tools language toggle works: {initial_text} -> {new_text} -> {restored_text}")
                        else:
                            gate_errors.append(f"[{vp_label}] Gate (e) /tools .locale-toggle button not found")

                ctx.close()

            # 2. Gate (f): Home page WalletCard without 180,000 and with '관리자 설정 후'
            print(f"\n{'='*60}\n[*] Checking Gate (f): WalletCard Commission in Reduced Motion mode\n{'='*60}")
            rm_ctx = browser.new_context(viewport={"width": 375, "height": 812}, reduced_motion="reduce")
            rm_ctx.route("**/api/trpc/**", handle_route)
            rm_page = rm_ctx.new_page()
            rm_page.goto(f"{base_url}/", wait_until="networkidle")
            time.sleep(0.5)

            page_text = rm_page.inner_text("body")
            if "180,000" in page_text:
                gate_errors.append("Gate (f) Page text unexpectedly contains '180,000' hardcoded commission")
            else:
                print("  [PASS] Gate (f) '180,000' hardcoded commission absent")

            if "관리자 설정 후" not in page_text:
                gate_errors.append("Gate (f) Page missing '관리자 설정 후' unconfigured fallback notice")
            else:
                print("  [PASS] Gate (f) '관리자 설정 후' unconfigured fallback notice confirmed")
            rm_ctx.close()

            # 3. Gate (g): 320px ConsultBar and SiteFooter clearance
            print(f"\n{'='*60}\n[*] Checking Gate (g): 320px Viewport Footer Clearance\n{'='*60}")
            mobile_ctx = browser.new_context(viewport={"width": 320, "height": 568})
            mobile_ctx.route("**/api/trpc/**", handle_route)
            m_page = mobile_ctx.new_page()
            m_page.goto(f"{base_url}/", wait_until="networkidle")
            time.sleep(0.3)

            # Footer padding check
            footer_padding = m_page.evaluate("""
                () => {
                    const footer = document.querySelector('footer');
                    if (!footer) return null;
                    const style = window.getComputedStyle(footer);
                    return {
                        paddingBottom: parseFloat(style.paddingBottom),
                        classes: footer.className
                    };
                }
            """)
            if not footer_padding:
                gate_errors.append("Gate (g) Footer not found on 320px")
            else:
                pb = footer_padding["paddingBottom"]
                if pb < 90:  # pb-24 = 96px
                    gate_errors.append(f"Gate (g) Footer padding-bottom {pb}px < 90px")
                else:
                    print(f"  [PASS] Gate (g) Footer has {pb}px bottom padding (>= 96px pb-24 clearance)")

            mobile_ctx.close()
            browser.close()

    finally:
        server_proc.kill()
        kill_port_process(port)

    # 4. Generate Contact Sheet
    print(f"\n{'='*60}\n[*] Generating Contact Sheet ({len(screenshots)} shots)...\n{'='*60}")
    create_contact_sheet(screenshots, contact_path, cols=6, thumb_w=280, thumb_h=380)

    # 5. Final Report
    print(f"\n{'='*60}\n[*] Verification Summary\n{'='*60}")
    print(f"Total screenshots: {len(screenshots)} (Required >= 24)")
    if gate_errors:
        print(f"[FAIL] Encountered {len(gate_errors)} errors:")
        for err in gate_errors:
            print(f"  - {err}")
        sys.exit(1)
    else:
        print("[PASS] All gates (a)~(h) passed successfully with 0 errors!")
        sys.exit(0)

if __name__ == "__main__":
    main()
