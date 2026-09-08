import os
import sys
import json
import time
import socket
import urllib.request
import subprocess
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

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

def rects_intersect(r1, r2):
    if not r1 or not r2:
        return False
    return not (
        r1["x"] + r1["width"] <= r2["x"] or
        r2["x"] + r2["width"] <= r1["x"] or
        r1["y"] + r1["height"] <= r2["y"] or
        r2["y"] + r2["height"] <= r1["y"]
    )

def create_contact_sheet(image_paths, output_path, cols=4, thumb_w=360, thumb_h=500):
    if not image_paths:
        return
    rows = (len(image_paths) + cols - 1) // cols
    header_h = 40
    sheet_w = cols * thumb_w
    sheet_h = rows * (thumb_h + header_h)

    sheet = Image.new("RGB", (sheet_w, sheet_h), color=(245, 247, 250))
    draw = ImageDraw.Draw(sheet)

    try:
        font = ImageFont.truetype("arial.ttf", 16)
    except Exception:
        font = ImageFont.load_default()

    for idx, img_path in enumerate(image_paths):
        r = idx // cols
        c = idx % cols
        x = c * thumb_w
        y = r * (thumb_h + header_h)

        label = os.path.basename(img_path)
        draw.rectangle([x, y, x + thumb_w, y + header_h], fill=(8, 48, 76))
        draw.text((x + 10, y + 10), label, fill=(255, 255, 255), font=font)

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
    contact_path = os.path.join(script_dir, "contact.png")

    port = 4198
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
    console_errors = []
    screenshots = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            viewports = [
                (320, 568, "320"),
                (375, 812, "375"),
                (768, 1024, "768")
            ]

            def make_context_and_page(viewport_w, viewport_h, rm=None, page_tag=""):
                opts = {"viewport": {"width": viewport_w, "height": viewport_h}}
                if rm:
                    opts["reduced_motion"] = rm
                ctx = browser.new_context(**opts)
                ctx.route("**/api/trpc/**", lambda route: route.fulfill(
                    status=200,
                    content_type="application/json",
                    body='[{"result":{"data":null}}]'
                ))
                p = ctx.new_page()
                p.on("console", lambda msg: console_errors.append(f"[{vp_label}][{page_tag}] {msg.text}") if msg.type == "error" else None)
                return ctx, p

            for w, h, vp_label in viewports:
                print(f"\n{'='*50}\n[*] Checking Viewport: {w}x{h} ({vp_label})\n{'='*50}")

                # ----------------------------------------------------
                # Page 1: /apply
                # ----------------------------------------------------
                print(f"[*] Checking /apply on {vp_label}...")
                context, page = make_context_and_page(w, h, page_tag="apply")

                page.goto(f"{base_url}/apply")
                page.wait_for_selector(".consent-accordion")
                time.sleep(0.3)

                # Gate (a): 3 consent items: span text not empty, width >= 120px, badge exists
                consent_items = page.query_selector_all(".consent-accordion li")
                if len(consent_items) != 3:
                    gate_errors.append(f"Gate (a) [{vp_label}]: Expected 3 consent items, got {len(consent_items)}")
                else:
                    print(f"  [PASS] Found 3 consent items on {vp_label}")

                for idx, it in enumerate(consent_items):
                    span = it.query_selector("label span[id^='consent-item-']")
                    if not span:
                        gate_errors.append(f"Gate (a) [{vp_label}]: Missing label span for consent item {idx+1}")
                        continue
                    span_text = span.inner_text().strip()
                    span_box = span.bounding_box()
                    badge = it.query_selector("label span[id^='consent-item-'] > span")
                    badge_text = badge.inner_text().strip() if badge else ""

                    if not span_text:
                        gate_errors.append(f"Gate (a) [{vp_label}]: Item {idx+1} span text is empty")
                    if not span_box or span_box["width"] < 120:
                        w_val = span_box["width"] if span_box else 0
                        gate_errors.append(f"Gate (a) [{vp_label}]: Item {idx+1} width {w_val:.1f}px < 120px")
                    else:
                        print(f"  [PASS] Item {idx+1} width: {span_box['width']:.1f}px >= 120px")

                    if not badge or ("필수" not in badge_text and "선택" not in badge_text):
                        gate_errors.append(f"Gate (a) [{vp_label}]: Item {idx+1} missing [필수]/[선택] badge (got '{badge_text}')")
                    else:
                        print(f"  [PASS] Item {idx+1} badge '{badge_text}' verified")

                # Master label height <= 2 lines (lineHeight * 2 + 4)
                master_strong = page.query_selector(".consent-accordion label:has(input[aria-label='약관 전체 동의']) strong")
                if master_strong:
                    m_box = master_strong.bounding_box()
                    m_lh = master_strong.evaluate("el => parseFloat(window.getComputedStyle(el).lineHeight) || 20")
                    max_allowed_h = m_lh * 2 + 4
                    if m_box and m_box["height"] > max_allowed_h:
                        gate_errors.append(f"Gate (a) [{vp_label}]: Master label height {m_box['height']}px > {max_allowed_h}px (2 lines)")
                    else:
                        h_val = m_box['height'] if m_box else 0
                        print(f"  [PASS] Master label height: {h_val:.1f}px <= {max_allowed_h:.1f}px (2 lines max)")

                # Gate (d): Header vs next sibling overlap on /apply
                header = page.query_selector("header.sticky")
                next_sib = header.evaluate_handle("el => el.nextElementSibling").as_element() if header else None
                h_box = header.bounding_box() if header else None
                ns_box = next_sib.bounding_box() if next_sib else None
                if rects_intersect(h_box, ns_box):
                    gate_errors.append(f"Gate (d) [{vp_label}]: Header rect {h_box} overlaps with next sibling {ns_box}")
                else:
                    print(f"  [PASS] Header and next sibling have 0 overlap on {vp_label}")

                # Apply header back / Aa button overlap check
                apply_header = page.query_selector(".apply-header")
                ah_box = apply_header.bounding_box() if apply_header else None
                if rects_intersect(h_box, ah_box):
                    gate_errors.append(f"Gate (d) [{vp_label}]: Header rect {h_box} overlaps with apply-header {ah_box}")
                else:
                    print(f"  [PASS] Header and apply-header have 0 overlap on {vp_label}")

                shot_apply = os.path.join(shots_dir, f"apply_{vp_label}.png")
                page.screenshot(path=shot_apply)
                screenshots.append(shot_apply)
                print(f"  [*] Captured: {shot_apply}")
                context.close()

                # ----------------------------------------------------
                # Page 2: /tools
                # ----------------------------------------------------
                print(f"[*] Checking /tools on {vp_label}...")
                context, page = make_context_and_page(w, h, page_tag="tools")

                page.goto(f"{base_url}/tools")
                page.wait_for_selector("#tools-main")
                time.sleep(0.3)

                # Gate (b): 4 assessment items distinct blocks with distinct top coordinates
                q_items = page.query_selector_all(".assessment-item")
                if len(q_items) != 4:
                    gate_errors.append(f"Gate (b) [{vp_label}]: Expected 4 assessment items, got {len(q_items)}")
                else:
                    tops = []
                    for idx, q in enumerate(q_items):
                        box = q.bounding_box()
                        if box:
                            tops.append(box["y"])
                    if len(set(tops)) != 4:
                        gate_errors.append(f"Gate (b) [{vp_label}]: Assessment item top coordinates are not all distinct: {tops}")
                    else:
                        print(f"  [PASS] 4 assessment items have 4 distinct tops on {vp_label}: {tops}")

                # Gate (c): leaf elements with only "11" count == 0; Education hub has Korean sentence length >= 8
                eleven_count = page.evaluate('() => Array.from(document.querySelectorAll("*")).filter(el => el.children.length === 0 && el.textContent.trim() === "11").length')
                if eleven_count != 0:
                    gate_errors.append(f"Gate (c) [{vp_label}]: Found {eleven_count} leaf element(s) with text '11'")
                else:
                    print(f"  [PASS] 0 leaf elements with dummy '11' on {vp_label}")

                ed_card = page.query_selector("section.tool-content-card")
                if not ed_card:
                    gate_errors.append(f"Gate (c) [{vp_label}]: Missing education hub card")
                else:
                    ed_text = ed_card.inner_text()
                    has_korean_sentence = any(len(line.strip()) >= 8 for line in ed_text.splitlines() if any('\uac00' <= char <= '\ud7a3' for char in line))
                    if not has_korean_sentence:
                        gate_errors.append(f"Gate (c) [{vp_label}]: Education hub card does not have Korean sentence length >= 8")
                    else:
                        print(f"  [PASS] Education hub card has valid Korean content on {vp_label}")

                # Gate (d): CTA banner rect and all h2/h3 rects intersection == 0
                cb = page.query_selector("[role='region'][aria-label='상담 신청 빠른 실행']")
                cb_box = cb.bounding_box() if cb else None
                headings = page.query_selector_all("h2, h3")
                cb_overlaps = []
                for h_el in headings:
                    hb = h_el.bounding_box()
                    if hb and cb_box and rects_intersect(cb_box, hb):
                        cb_overlaps.append((h_el.inner_text().strip(), hb))

                if cb_overlaps:
                    gate_errors.append(f"Gate (d) [{vp_label}]: CTA banner overlaps with headings: {cb_overlaps}")
                else:
                    print(f"  [PASS] CTA banner has 0 overlap with all {len(headings)} headings on {vp_label}")

                # Header rect vs next sibling on /tools
                header = page.query_selector("header.sticky")
                next_sib = header.evaluate_handle("el => el.nextElementSibling").as_element() if header else None
                h_box = header.bounding_box() if header else None
                ns_box = next_sib.bounding_box() if next_sib else None
                if rects_intersect(h_box, ns_box):
                    gate_errors.append(f"Gate (d) [{vp_label}]: Header rect {h_box} overlaps with next sibling {ns_box} on /tools")
                else:
                    print(f"  [PASS] Header and next sibling have 0 overlap on /tools {vp_label}")

                shot_tools = os.path.join(shots_dir, f"tools_{vp_label}.png")
                page.screenshot(path=shot_tools)
                screenshots.append(shot_tools)
                print(f"  [*] Captured: {shot_tools}")
                context.close()

                # ----------------------------------------------------
                # Page 3: / (normal)
                # ----------------------------------------------------
                print(f"[*] Checking / (normal) on {vp_label}...")
                context, page = make_context_and_page(w, h, page_tag="home")

                page.goto(f"{base_url}/")
                page.wait_for_selector("header.sticky")
                time.sleep(0.3)

                header = page.query_selector("header.sticky")
                next_sib = header.evaluate_handle("el => el.nextElementSibling").as_element() if header else None
                h_box = header.bounding_box() if header else None
                ns_box = next_sib.bounding_box() if next_sib else None
                if rects_intersect(h_box, ns_box):
                    gate_errors.append(f"Gate (d) [{vp_label}]: Header rect {h_box} overlaps with next sibling {ns_box} on /")
                else:
                    print(f"  [PASS] Header and next sibling have 0 overlap on / {vp_label}")

                shot_home = os.path.join(shots_dir, f"home_{vp_label}.png")
                page.screenshot(path=shot_home)
                screenshots.append(shot_home)
                print(f"  [*] Captured: {shot_home}")
                context.close()

                # ----------------------------------------------------
                # Page 4: / (reduced_motion="reduce")
                # ----------------------------------------------------
                print(f"[*] Checking / (reduced_motion='reduce') on {vp_label}...")
                context_rm, page_rm = make_context_and_page(w, h, rm="reduce", page_tag="home_rm")

                page_rm.goto(f"{base_url}/")
                page_rm.wait_for_selector("[data-testid='hero-scroll-static']")
                time.sleep(0.3)

                # Gate (e): 6 product cards rects have 0 intersection with headline rect, 0 intersection with each other
                headline = page_rm.query_selector("[data-testid='hero-static-headline-block']") or page_rm.query_selector("h1")
                hl_box = headline.bounding_box() if headline else None
                if not hl_box:
                    gate_errors.append(f"Gate (e) [{vp_label}]: Could not find reduced-motion headline box")
                else:
                    print(f"  [PASS] Found reduced-motion headline on {vp_label}")

                cards = page_rm.query_selector_all(".hero-static-card")
                if len(cards) != 6:
                    gate_errors.append(f"Gate (e) [{vp_label}]: Expected 6 static hero cards, got {len(cards)}")
                else:
                    print(f"  [PASS] Found 6 static hero cards on {vp_label}")

                card_boxes = [c.bounding_box() for c in cards]
                # Headline vs card overlap
                for idx, cbx in enumerate(card_boxes):
                    if rects_intersect(hl_box, cbx):
                        gate_errors.append(f"Gate (e) [{vp_label}]: Card {idx+1} {cbx} overlaps with headline {hl_box}")

                # Card vs card overlap
                card_overlaps = []
                for i in range(len(card_boxes)):
                    for j in range(i + 1, len(card_boxes)):
                        if rects_intersect(card_boxes[i], card_boxes[j]):
                            card_overlaps.append((i+1, j+1, card_boxes[i], card_boxes[j]))

                if card_overlaps:
                    gate_errors.append(f"Gate (e) [{vp_label}]: Reduced motion cards overlap each other: {card_overlaps}")
                else:
                    print(f"  [PASS] 6 reduced-motion cards have 0 mutual overlap on {vp_label}")

                shot_rm = os.path.join(shots_dir, f"home_reduced_{vp_label}.png")
                page_rm.screenshot(path=shot_rm)
                screenshots.append(shot_rm)
                print(f"  [*] Captured: {shot_rm}")
                context_rm.close()

            browser.close()

    finally:
        server_proc.kill()

    # Generate contact sheet
    print(f"\n[*] Generating contact sheet with {len(screenshots)} screenshots...")
    create_contact_sheet(screenshots, contact_path, cols=4)

    print("\n" + "="*50)
    print("VERIFICATION REPORT SUMMARY")
    print("="*50)
    print(f"Total screenshots taken: {len(screenshots)} (minimum: 12)")
    print(f"Console errors: {len(console_errors)}")
    for ce in console_errors:
        print(f"  [CONSOLE ERROR] {ce}")
    print(f"Gate errors: {len(gate_errors)}")
    for ge in gate_errors:
        print(f"  [GATE ERROR] {ge}")

    if len(screenshots) < 12:
        print(f"[FAIL] Only {len(screenshots)} screenshots taken, minimum required is 12.")
        sys.exit(1)

    if console_errors:
        print(f"[FAIL] {len(console_errors)} console errors found.")
        sys.exit(1)

    if gate_errors:
        print(f"[FAIL] {len(gate_errors)} gate failures detected.")
        sys.exit(1)

    print("\n[SUCCESS] All gates passed with 0 errors! Exit code 0.")
    sys.exit(0)

if __name__ == "__main__":
    main()
