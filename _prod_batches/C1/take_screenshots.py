import os, sys, time, json, socket, subprocess, urllib.request
from playwright.sync_api import sync_playwright

def is_port_in_use(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex(('127.0.0.1', port)) == 0

def wait_for_server(url, timeout=30):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status == 200: return True
        except Exception:
            time.sleep(0.5)
    return False

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(script_dir, '..', '..'))
    port = 4173
    server_proc = None
    if not is_port_in_use(port):
        print(f'[*] Starting vite preview on port {port}...')
        server_proc = subprocess.Popen(
            f'npx.cmd vite preview --outDir ../dist/public --port {port} --strictPort',
            cwd=os.path.join(repo_root, 'customer-home'), shell=True,
            stdout=subprocess.PIPE, stderr=subprocess.PIPE
        )
    url = f'http://127.0.0.1:{port}/admin/marketing-consents'
    if not wait_for_server(f'http://127.0.0.1:{port}/', timeout=30):
        print(f'[FAIL] Server failed to start on port {port}')
        if server_proc: server_proc.kill()
        sys.exit(1)

    print('[*] Server ready. Launching Playwright Chrome...')
    shot_main = os.path.join(script_dir, 'marketing_consents_375px.png')
    shot_modal = os.path.join(script_dir, 'marketing_consents_modal_375px.png')

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='chrome', headless=True)
            ctx = browser.new_context(viewport={'width': 375, 'height': 812}, device_scale_factor=2, is_mobile=True, has_touch=True)
            page = ctx.new_page()

            page.add_init_script('''
            const mockUser = { uid: 'president-1', email: 'president@coway.test', displayName: '김대표',
              getIdToken: async () => 'mock-token', _stopProactiveRefresh: () => {},
              _startProactiveRefresh: () => {}, _assign: () => {}, reload: async () => {} };
            Object.defineProperty(Object.prototype, 'currentUser', { get() { return mockUser; }, set(v) {}, configurable: true });
            Object.defineProperty(Object.prototype, '_isInitialized', { get() { return true; }, set(v) {}, configurable: true });
            ''')

            def handle_route(route):
                req_url = route.request.url
                is_batch = 'batch=1' in req_url
                path_part = req_url.split('/api/trpc/')[1].split('?')[0]
                results = []
                for proc in path_part.split(','):
                    if 'auth.me' in proc:
                        val = {'role': 'president', 'openId': 'president-1', 'email': 'president@coway.test',
                               'mfaEnabled': True, 'mfaVerified': True, 'mfaSetupRequired': False}
                    elif 'admin.me' in proc:
                        val = {'role': 'president', 'name': '김대표', 'email': 'president@coway.test', 'branchId': 'gangnam'}
                    elif 'attendance' in proc:
                        val = {'status': 'on_duty', 'clockIn': '09:00'}
                    elif 'marketingConsents.list' in proc:
                        val = {'items': [
                            {'id': 'lead-1', 'source': 'customer', 'name': '김민준', 'phone': '010-****-1234',
                             'marketingConsentAt': '2026-08-15 14:30', 'nightConsent': True, 'needsRenewal': False, 'lastContactedAt': '2026-09-01'},
                            {'id': 'part-1', 'source': 'partner', 'name': '이서연', 'phone': '010-****-5678',
                             'marketingConsentAt': '2024-03-10 09:15', 'nightConsent': False, 'needsRenewal': True, 'lastContactedAt': '-'},
                            {'id': 'lead-2', 'source': 'customer', 'name': '박지훈', 'phone': '010-****-9012',
                             'marketingConsentAt': '2025-11-20 16:45', 'nightConsent': True, 'needsRenewal': False, 'lastContactedAt': '2026-08-28'},
                            {'id': 'part-2', 'source': 'partner', 'name': '최유진', 'phone': '010-****-3456',
                             'marketingConsentAt': '2026-01-05 11:00', 'nightConsent': False, 'needsRenewal': False, 'lastContactedAt': '-'}
                        ], 'nextCursor': None}
                    else:
                        val = []
                    results.append({'result': {'data': {'json': val}}})
                route.fulfill(status=200, content_type='application/json', body=json.dumps(results if is_batch else results[0]))

            page.route('**/api/trpc/**', handle_route)
            print('[*] Navigating to:', url)
            page.goto(url, wait_until='networkidle')
            page.wait_for_timeout(1500)

            # 1. Main Page Screenshot (375x812)
            print(f'[*] Capturing main page screenshot: {shot_main}')
            page.screenshot(path=shot_main, full_page=False)

            # 2. Open CSV Export Modal and capture modal dialog
            export_btn = page.locator('button:has-text("선택 CSV 내보내기")').first
            export_btn.click()
            page.wait_for_timeout(500)

            print(f'[*] Capturing modal screenshot: {shot_modal}')
            page.screenshot(path=shot_modal, full_page=False)

            browser.close()
            print('[*] Screenshots captured successfully!')
    finally:
        if server_proc:
            try: server_proc.kill()
            except Exception: pass

if __name__ == '__main__':
    main()
