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

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(script_dir, '..', '..'))
    partners_dir = os.path.join(repo_root, 'partners-recruiting')
    
    port = 4192
    if is_port_in_use(port):
        kill_port_process(port)
        time.sleep(1)

    print(f'[*] Starting vite preview on port {port} in {partners_dir}...')
    server_proc = subprocess.Popen(
        f'npx vite preview --port {port} --strictPort',
        cwd=partners_dir,
        shell=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE
    )

    url = f'http://127.0.0.1:{port}/apply'
    if not wait_for_server(url, timeout=30):
        print(f'[FAIL] Server failed to start on {url}')
        try:
            server_proc.kill()
        except Exception:
            pass
        sys.exit(1)

    print('[*] Server is up and ready at', url)

    shot_collapsed = os.path.join(script_dir, 'screenshot_collapsed_375px.png')
    shot_expanded = os.path.join(script_dir, 'screenshot_expanded_375px.png')

    try:
        with sync_playwright() as p:
            print('[*] Launching Chrome browser (channel="chrome")...')
            browser = p.chromium.launch(channel="chrome", headless=True)
            context = browser.new_context(
                viewport={'width': 375, 'height': 812},
                device_scale_factor=2,
                is_mobile=True,
                has_touch=True
            )
            page = context.new_page()
            page.goto(url, wait_until='networkidle')
            page.wait_for_timeout(1000)

            # Scroll to consent accordion section
            consent_elem = page.locator('fieldset[aria-label="약관 및 개인정보 동의"]').first
            if consent_elem.count() > 0:
                consent_elem.scroll_into_view_if_needed()
                page.wait_for_timeout(500)

            print(f'[*] Taking collapsed screenshot: {shot_collapsed}')
            page.screenshot(path=shot_collapsed, full_page=False)

            # Click chevron button to expand the first consent item
            chevron = page.locator('button[aria-label*="상세"]').first
            if chevron.count() > 0:
                chevron.click()
                page.wait_for_timeout(600)
                print('[*] Clicked chevron to expand accordion.')

            print(f'[*] Taking expanded screenshot: {shot_expanded}')
            page.screenshot(path=shot_expanded, full_page=False)

            browser.close()
            print('[*] Screenshots captured successfully!')
    finally:
        try:
            kill_port_process(port)
            server_proc.kill()
        except Exception:
            pass

if __name__ == '__main__':
    main()
