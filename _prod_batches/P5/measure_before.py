import os
import sys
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
    repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    partners_dir = os.path.join(repo_root, "partners-recruiting")

    port = 4195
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

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 375, "height": 812})

        print("\n=== MEASURING /apply at 375x812 ===")
        page.goto(f"{base_url}/apply")
        page.wait_for_selector(".consent-accordion")

        # Measure master header
        master_label = page.query_selector(".consent-accordion div.flex label")
        master_label_box = master_label.bounding_box() if master_label else None
        master_span = page.query_selector(".consent-accordion div.flex span")
        master_span_box = master_span.bounding_box() if master_span else None
        print(f"Master label rect: {master_label_box}")
        print(f"Master right span ('선택 동의 포함') rect: {master_span_box}")

        # Measure each item label span
        items = page.query_selector_all(".consent-accordion li")
        print(f"Found {len(items)} consent items")
        for idx, item in enumerate(items):
            label = item.query_selector("label")
            label_box = label.bounding_box() if label else None
            span = item.query_selector("label > span")
            span_box = span.bounding_box() if span else None
            computed = page.evaluate("(el) => { const s = window.getComputedStyle(el); return { overflow: s.overflow, whiteSpace: s.whiteSpace, textOverflow: s.textOverflow, width: s.width, display: s.display }; }", span)
            inner_text = span.inner_text() if span else ""
            print(f"\nItem {idx+1}:")
            print(f"  label rect: {label_box}")
            print(f"  span rect: {span_box}")
            print(f"  span innerText: {repr(inner_text)}")
            print(f"  span computedStyle: {computed}")

        # Also measure /apply header overlap
        site_header = page.query_selector("header.sticky")
        site_box = site_header.bounding_box() if site_header else None
        apply_header = page.query_selector("header.apply-header")
        apply_box = apply_header.bounding_box() if apply_header else None
        print(f"\nSiteHeader rect: {site_box}")
        print(f"ApplyHeader rect: {apply_box}")

        # Also check /tools at 375x812
        print("\n=== MEASURING /tools at 375x812 ===")
        page.goto(f"{base_url}/tools")
        page.wait_for_selector("#tools-main")
        assessment_inputs = page.query_selector_all(".assessment-list input")
        print(f"Found {len(assessment_inputs)} assessment questions")
        for i, inp in enumerate(assessment_inputs):
            parent = inp.evaluate_handle("el => el.closest('label') || el")
            box = parent.as_element().bounding_box()
            print(f"  Assessment Q{i+1} box: {box}")

        # ConsultBar and H2 overlap
        consult_bar = page.query_selector("[role='region'][aria-label='상담 신청 빠른 실행']")
        cb_box = consult_bar.bounding_box() if consult_bar else None
        print(f"\nConsultBar rect: {cb_box}")
        h2s = page.query_selector_all("h2")
        for h in h2s:
            t = h.inner_text()
            hb = h.bounding_box()
            overlap = False
            if cb_box and hb:
                overlap = not (hb['x'] + hb['width'] <= cb_box['x'] or cb_box['x'] + cb_box['width'] <= hb['x'] or hb['y'] + hb['height'] <= cb_box['y'] or cb_box['y'] + cb_box['height'] <= hb['y'])
            print(f"  H2 '{t}' rect: {hb}, overlaps with ConsultBar: {overlap}")

        browser.close()

    server_proc.kill()

if __name__ == "__main__":
    main()
