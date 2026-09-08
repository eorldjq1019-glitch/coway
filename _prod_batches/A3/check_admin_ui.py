import os, sys, time, json, socket, subprocess, urllib.request
from PIL import Image, ImageDraw, ImageFont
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

ROUTES = [
    ("/admin", "dashboard"),
    ("/admin/partner-messages", "partner_messages"),
    ("/admin/partner-settings", "partner_settings"),
    ("/admin/marketing-consents", "marketing_consents"),
    ("/admin/system", "system"),
    ("/admin/developer-console", "developer_console"),
]

VIEWPORTS = [
    {"width": 375, "height": 812, "name": "375x812"},
    {"width": 1440, "height": 900, "name": "1440x900"},
]

THEMES = ["light", "dark"]

FAKE_BRANCHES = ["강남 본점", "분당 지점", "수원 지점", "부산 지점"]

JS_CONTRAST_CHECK = """
() => {
  const violations = [];
  
  function parseColor(str) {
    if (!str || str === 'transparent' || str === 'inherit') return null;
    const m = str.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
    if (!m) return null;
    return {
      r: parseInt(m[1], 10),
      g: parseInt(m[2], 10),
      b: parseInt(m[3], 10),
      a: m[4] !== undefined ? parseFloat(m[4]) : 1.0
    };
  }
  
  function getEffectiveBg(el) {
    let cur = el;
    const stack = [];
    while (cur && cur !== document.documentElement) {
      const style = window.getComputedStyle(cur);
      const bg = parseColor(style.backgroundColor);
      if (bg && bg.a > 0) {
        stack.unshift(bg);
      }
      cur = cur.parentElement;
    }
    const isDark = document.documentElement.classList.contains('dark') || document.querySelector('.admin-shell-dark');
    let currR = isDark ? 4 : 246;
    let currG = isDark ? 21 : 247;
    let currB = isDark ? 15 : 245;

    for (const c of stack) {
      currR = Math.round(c.a * c.r + (1 - c.a) * currR);
      currG = Math.round(c.a * c.g + (1 - c.a) * currG);
      currB = Math.round(c.a * c.b + (1 - c.a) * currB);
    }
    return { r: currR, g: currG, b: currB };
  }
  
  function relLum(rgb) {
    const sRGB = [rgb.r / 255, rgb.g / 255, rgb.b / 255].map(v => {
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2];
  }
  
  function contrastRatio(lum1, lum2) {
    const l1 = Math.max(lum1, lum2);
    const l2 = Math.min(lum1, lum2);
    return (l1 + 0.05) / (l2 + 0.05);
  }

  const all = document.querySelectorAll('*');
  for (const el of all) {
    if (el.closest('[data-testid="pii-watermark"]') || el.closest('.pii-watermark-grid')) continue;
    if (['SCRIPT', 'STYLE', 'SVG', 'PATH', 'NOSCRIPT'].includes(el.tagName)) continue;
    if (el.hasAttribute('disabled') || el.closest('[disabled]')) continue;
    
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) continue;
    
    let hasDirectText = false;
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0) {
        hasDirectText = true;
        break;
      }
    }
    const isInput = el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA';
    if (!hasDirectText && !isInput) continue;
    
    const textSample = el.textContent?.trim().slice(0, 30) || (el.value || el.placeholder || '');
    if (!textSample) continue;
    
    const fg = parseColor(style.color);
    if (!fg) continue;
    const bg = getEffectiveBg(el);
    
    let realFgR = fg.r, realFgG = fg.g, realFgB = fg.b;
    if (fg.a < 1) {
      realFgR = Math.round(fg.a * fg.r + (1 - fg.a) * bg.r);
      realFgG = Math.round(fg.a * fg.g + (1 - fg.a) * bg.g);
      realFgB = Math.round(fg.a * fg.b + (1 - fg.a) * bg.b);
    }
    
    const fgLum = relLum({ r: realFgR, g: realFgG, b: realFgB });
    const bgLum = relLum(bg);
    const ratio = contrastRatio(fgLum, bgLum);
    
    const fontSize = parseFloat(style.fontSize) || 14;
    const fontWeight = parseInt(style.fontWeight, 10) || 400;
    const isLarge = fontSize >= 24 || (fontSize >= 18.5 && fontWeight >= 700);
    const minRatio = isLarge ? 3.0 : 4.5;
    
    if (ratio < minRatio) {
      violations.push({
        tag: el.tagName,
        class: el.className,
        text: textSample,
        ratio: Math.round(ratio * 100) / 100,
        minRequired: minRatio,
        fg: `rgb(${realFgR},${realFgG},${realFgB})`,
        bg: `rgb(${bg.r},${bg.g},${bg.b})`
      });
    }
  }
  return violations;
}
"""

def generate_contact_sheet(shots, out_path):
    if not shots: return
    # Grid of shots: 6 columns x 4 rows
    cols = 4
    rows = (len(shots) + cols - 1) // cols
    thumb_w, thumb_h = 300, 200
    sheet = Image.new('RGB', (cols * thumb_w, rows * thumb_h + 40), (20, 20, 20))
    draw = ImageDraw.Draw(sheet)
    
    try:
        font = ImageFont.load_default()
    except Exception:
        font = None
        
    draw.text((10, 12), f"COWAY ADMIN UI VALIDATION (A3) - {len(shots)} SHOTS", fill=(255, 255, 255), font=font)
    
    for i, shot in enumerate(shots):
        r = i // cols
        c = i % cols
        x = c * thumb_w
        y = 40 + r * thumb_h
        try:
            im = Image.open(shot['path'])
            im.thumbnail((thumb_w - 10, thumb_h - 24))
            sheet.paste(im, (x + 5, y + 18))
            draw.text((x + 6, y + 2), f"{shot['name']}", fill=(200, 200, 200), font=font)
        except Exception as e:
            print(f"[WARN] Failed to paste thumbnail {shot['path']}: {e}")
            
    sheet.save(out_path)
    print(f"[*] Contact sheet saved to: {out_path}")

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(script_dir, '..', '..'))
    shots_dir = os.path.join(script_dir, 'shots')
    os.makedirs(shots_dir, exist_ok=True)
    
    port = 4173
    server_proc = None
    if not is_port_in_use(port):
        print(f'[*] Starting vite preview on port {port}...')
        server_proc = subprocess.Popen(
            f'npx.cmd vite preview --outDir ../dist/public --port {port} --strictPort',
            cwd=os.path.join(repo_root, 'customer-home'), shell=True,
            stdout=subprocess.PIPE, stderr=subprocess.PIPE
        )
    
    if not wait_for_server(f'http://127.0.0.1:{port}/', timeout=30):
        print(f'[FAIL] Server failed to start on port {port}')
        if server_proc: server_proc.kill()
        sys.exit(1)
        
    print('[*] Vite preview server ready.')
    
    gate_results = {
        "check_a_contrast": {"pass": True, "violations_count": 0, "violations": []},
        "check_b_theme": {"pass": True, "light_luminance": None, "dark_luminance": None},
        "check_c_watermark": {"pass": True, "admin_opacity": None, "consents_opacity": None},
        "check_d_fake_branches": {"pass": True, "fake_found": []},
        "check_e_sidebar_search": {"pass": True, "autocomplete_off": True, "notice_visible": True},
        "check_f_api_key_relocation": {"pass": True, "system_keys": 0, "dev_keys": 0},
        "check_g_marketing_consents": {"pass": True, "night_count": 0, "has_header": True},
        "check_h_unimplemented_routes": {"pass": True, "mbo_found": 0, "inventory_found": 0},
        "console_errors": [],
        "screenshots_count": 0,
        "overall_pass": True
    }
    
    captured_shots = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='chrome', headless=True)
            
            for vp in VIEWPORTS:
                for theme in THEMES:
                    ctx = browser.new_context(
                        viewport={'width': vp['width'], 'height': vp['height']},
                        device_scale_factor=1,
                        is_mobile=(vp['width'] < 600),
                        has_touch=(vp['width'] < 600)
                    )
                    page = ctx.new_page()
                    
                    # Console error listener
                    def on_console(msg):
                        if msg.type == "error":
                            text = msg.text
                            # Ignore harmless favicon/css font load warnings
                            if "favicon" not in text:
                                gate_results["console_errors"].append(text)
                    page.on("console", on_console)
                    
                    def on_response(resp):
                        if resp.status == 404:
                            print(f"[404 NOT FOUND] {resp.url}")
                    page.on("response", on_response)

                    # Mock Firebase Asset
                    def handle_firebase_asset(route):
                        js_mock = """
                        const mockUser = {
                          uid: 'president-1',
                          email: 'president@coway.test',
                          displayName: '김대표',
                          getIdToken: async () => 'mock-token',
                          _stopProactiveRefresh: () => {},
                          _startProactiveRefresh: () => {},
                          _assign: () => {},
                          reload: async () => {}
                        };
                        const mockAuth = {
                          currentUser: mockUser,
                          _isInitialized: true,
                          onAuthStateChanged: (cb) => {
                            setTimeout(() => cb(mockUser), 0);
                            return () => {};
                          },
                          signOut: async () => {}
                        };
                        export const firebaseApp = {};
                        export const firebaseAuth = mockAuth;
                        export async function getFirebase() { return { firebaseApp, auth: firebaseAuth }; }
                        export async function initializeFirebaseAnalytics() { return null; }
                        """
                        route.fulfill(status=200, content_type='application/javascript; charset=utf-8', body=js_mock)

                    page.route('**/assets/firebase-*.js', handle_firebase_asset)
                    
                    # Mock auth & local storage
                    page.add_init_script(f"""
                    window.localStorage.setItem('admin-theme', '{theme}');
                    const mockUser = {{
                      uid: 'president-1',
                      email: 'president@coway.test',
                      displayName: '김대표',
                      getIdToken: async () => 'mock-token',
                      _stopProactiveRefresh: () => {{}},
                      _startProactiveRefresh: () => {{}},
                      _assign: () => {{}},
                      reload: async () => {{}}
                    }};
                    Object.defineProperty(Object.prototype, 'currentUser', {{ get() {{ return mockUser; }}, set(v) {{}}, configurable: true }});
                    Object.defineProperty(Object.prototype, '_isInitialized', {{ get() {{ return true; }}, set(v) {{}}, configurable: true }});
                    """)
                    
                    # Mock tRPC
                    def handle_route(route):
                        req_url = route.request.url
                        is_batch = 'batch=1' in req_url
                        path_part = req_url.split('/api/trpc/')[1].split('?')[0]
                        results = []
                        for proc in path_part.split(','):
                            if 'auth.me' in proc:
                                val = {'role': 'super_admin', 'openId': 'president-1', 'email': 'president@coway.test', 'mfaEnabled': True, 'mfaVerified': True, 'mfaSetupRequired': False}
                            elif 'admin.me' in proc:
                                val = {'role': 'super_admin', 'name': '김대표', 'email': 'president@coway.test', 'branchId': 'gangnam'}
                            elif 'attendance' in proc:
                                val = {'status': 'on_duty', 'clockIn': '09:00'}
                            elif 'marketingConsents.list' in proc:
                                val = {'items': [
                                    {'id': 'lead-1', 'source': 'customer', 'name': '김민준', 'phone': '010-****-1234', 'marketingConsentAt': '2026-08-15 14:30', 'needsRenewal': False, 'lastContactedAt': '2026-09-01'},
                                    {'id': 'part-1', 'source': 'partner', 'name': '이서연', 'phone': '010-****-5678', 'marketingConsentAt': '2024-03-10 09:15', 'needsRenewal': True, 'lastContactedAt': '-'},
                                    {'id': 'lead-2', 'source': 'customer', 'name': '박지훈', 'phone': '010-****-9012', 'marketingConsentAt': '2025-11-20 16:45', 'needsRenewal': False, 'lastContactedAt': '2026-08-28'},
                                ], 'nextCursor': None}
                            elif 'partnerAdmin.templates' in proc:
                                val = [
                                    {'id': 'tmpl-1', 'type': 'thank_you', 'title': '접수 감사 알림톡', 'body': '고객님, 코웨이 홈 상담 접수가 정상 완료되었습니다.', 'isActive': True},
                                    {'id': 'tmpl-2', 'type': 'remind_1d', 'title': '상담 1일 전 리마인드', 'body': '내일 예정된 코웨이 홈 맞춤 상담 일정 안내입니다.', 'isActive': True}
                                ]
                            elif 'partnerAdmin.messageQueue' in proc:
                                val = [
                                    {'id': 'job-1', 'templateId': 'tmpl-1', 'recipientPhone': '010-****-1234', 'recipientName': '김민준', 'status': 'scheduled', 'scheduledAt': '2026-09-08 14:00'}
                                ]
                            elif 'partnerAdmin.settings' in proc:
                                val = {
                                    'kakaoChannelUrl': 'https://pf.kakao.com/_example',
                                    'messagingProvider': 'solapi',
                                    'heroTopEarning': 8500000,
                                    'heroAvgEarning': 2300000,
                                    'heroOfficeWorkerAvg': 3100000,
                                    'selfRentalAllowed': True,
                                    'commission': {'perUnitKrw': 150000, 'asOf': '2026-09', 'byCategory': {}},
                                    'recruitingClaims': {'supportMaxAmount': 3000000, 'supportCondition': '초기 정착 지원금', 'asOf': '2026-09', 'evidenceNote': '공정위 고지 기준'}
                                }
                            elif 'systemConfigs.list' in proc:
                                val = [
                                    {'key': 'emergency_sla_minutes', 'valueJson': 30},
                                    {'key': 'lead_auto_assignment', 'valueJson': True},
                                    {'key': 'solapi_sms', 'valueJson': {'apiKeyMasked': 'sol_***', 'apiSecretMasked': 'sec_***', 'senderPhone': '1588-5200', 'kakaoPfId': '@coway'}, 'isSecret': 1}
                                ]
                            elif 'leadInbox.list' in proc:
                                val = {'items': [], 'agentPendingCount': 0}
                            elif 'admin.listActiveSessions' in proc or 'admin.mySessions' in proc:
                                val = []
                            elif 'pricingRules.get' in proc:
                                val = None
                            elif 'pricingRules.specialCodes.list' in proc:
                                val = []
                            elif 'admin.dashboardLiveFeed' in proc:
                                val = []
                            elif 'admin.agentRadar' in proc:
                                val = []
                            elif 'admin.operationsTimeline' in proc:
                                val = []
                            else:
                                val = []
                            results.append({'result': {'data': {'json': val}}})
                        route.fulfill(status=200, content_type='application/json', body=json.dumps(results if is_batch else results[0]))
                    
                    page.route('**/api/trpc/**', handle_route)
                    
                    for route_path, slug in ROUTES:
                        target_url = f'http://127.0.0.1:{port}{route_path}'
                        page.goto(target_url, wait_until='networkidle')
                        page.wait_for_timeout(400)
                        
                        # Screenshot
                        shot_name = f"{slug}_{theme}_{vp['name']}.png"
                        shot_path = os.path.join(shots_dir, shot_name)
                        page.screenshot(path=shot_path, full_page=False)
                        captured_shots.append({"name": shot_name, "path": shot_path})
                        
                        # (a) Contrast Check
                        violations = page.evaluate(JS_CONTRAST_CHECK)
                        if violations:
                            for v in violations:
                                v["route"] = route_path
                                v["theme"] = theme
                                v["viewport"] = vp["name"]
                                gate_results["check_a_contrast"]["violations"].append(v)
                        
                        # (b) Theme Background Relative Luminance
                        if route_path == "/admin":
                            lum = page.evaluate("""() => {
                                const el = document.querySelector('.admin-shell');
                                if (!el) return null;
                                const bg = window.getComputedStyle(el).backgroundColor;
                                const m = bg.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
                                if (!m) return null;
                                const sRGB = [m[1], m[2], m[3]].map(c => {
                                    const v = parseInt(c, 10) / 255;
                                    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
                                });
                                return 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2];
                            }""")
                            if theme == "light" and gate_results["check_b_theme"]["light_luminance"] is None:
                                gate_results["check_b_theme"]["light_luminance"] = lum
                                if lum is None or lum < 0.5:
                                    gate_results["check_b_theme"]["pass"] = False
                            elif theme == "dark" and gate_results["check_b_theme"]["dark_luminance"] is None:
                                gate_results["check_b_theme"]["dark_luminance"] = lum
                                if lum is None or lum > 0.2:
                                    gate_results["check_b_theme"]["pass"] = False

                        # (c) Watermark Opacity & Presence
                        if route_path == "/admin" and gate_results["check_c_watermark"]["admin_opacity"] is None:
                            wm_info = page.evaluate("""() => {
                                const wm = document.querySelector('[data-testid="pii-watermark"]');
                                if (!wm) return null;
                                return { exists: true, opacity: parseFloat(window.getComputedStyle(wm).opacity) };
                            }""")
                            if not wm_info or wm_info["opacity"] > 0.03:
                                gate_results["check_c_watermark"]["pass"] = False
                            gate_results["check_c_watermark"]["admin_opacity"] = wm_info["opacity"] if wm_info else None
                            
                        if route_path == "/admin/marketing-consents" and gate_results["check_c_watermark"]["consents_opacity"] is None:
                            wm_info = page.evaluate("""() => {
                                const wm = document.querySelector('[data-testid="pii-watermark"]');
                                if (!wm) return null;
                                return { exists: true, opacity: parseFloat(window.getComputedStyle(wm).opacity) };
                            }""")
                            if not wm_info or wm_info["opacity"] < 0.08:
                                gate_results["check_c_watermark"]["pass"] = False
                            gate_results["check_c_watermark"]["consents_opacity"] = wm_info["opacity"] if wm_info else None

                        # (d) Fake Branches Check
                        body_text = page.inner_text("body")
                        for fake in FAKE_BRANCHES:
                            if fake in body_text and fake not in gate_results["check_d_fake_branches"]["fake_found"]:
                                gate_results["check_d_fake_branches"]["fake_found"].append(fake)
                                gate_results["check_d_fake_branches"]["pass"] = False

                        # (e) Sidebar Search Check (tested on /admin on 1440x900)
                        if route_path == "/admin" and vp["width"] == 1440 and theme == "light":
                            search_input = page.locator('input[name="admin-menu-filter"]')
                            if search_input.count() > 0:
                                auto_comp = search_input.get_attribute("autocomplete")
                                if auto_comp != "off":
                                    gate_results["check_e_sidebar_search"]["autocomplete_off"] = False
                                    gate_results["check_e_sidebar_search"]["pass"] = False
                                search_input.fill("admin@example.com")
                                page.wait_for_timeout(300)
                                banner_text = page.locator('.admin-search-notice').first.inner_text() if page.locator('.admin-search-notice').count() > 0 else ""
                                if "이메일" not in banner_text:
                                    gate_results["check_e_sidebar_search"]["notice_visible"] = False
                                    gate_results["check_e_sidebar_search"]["pass"] = False
                                search_input.fill("")
                                page.wait_for_timeout(200)

                        # (f) API Key Relocation Check
                        if route_path == "/admin/system" and theme == "light" and vp["width"] == 1440:
                            pwd_inputs = page.locator('input[type="password"]').count()
                            sk_inputs = page.locator('input[placeholder*="sk-"]').count()
                            gate_results["check_f_api_key_relocation"]["system_keys"] = pwd_inputs + sk_inputs
                            if (pwd_inputs + sk_inputs) > 0:
                                gate_results["check_f_api_key_relocation"]["pass"] = False
                                
                        if route_path == "/admin/developer-console" and theme == "light" and vp["width"] == 1440:
                            dev_pwd_inputs = page.locator('input[type="password"]').count()
                            gate_results["check_f_api_key_relocation"]["dev_keys"] = dev_pwd_inputs
                            if dev_pwd_inputs == 0:
                                gate_results["check_f_api_key_relocation"]["pass"] = False

                        # (g) Marketing Consents Table Check
                        if route_path == "/admin/marketing-consents" and theme == "light" and vp["width"] == 1440:
                            page_text = page.inner_text(".admin-marketing-consents") if page.locator('.admin-marketing-consents').count() > 0 else page.inner_text("body")
                            night_count = page_text.count("야간")
                            gate_results["check_g_marketing_consents"]["night_count"] = night_count
                            if night_count > 0:
                                gate_results["check_g_marketing_consents"]["pass"] = False
                            has_hdr = page.locator('th:has-text("마케팅 수신 동의")').count() > 0
                            gate_results["check_g_marketing_consents"]["has_header"] = has_hdr
                            if not has_hdr:
                                gate_results["check_g_marketing_consents"]["pass"] = False

                        # (h) Unimplemented Routes in Sidebar Check
                        if vp["width"] == 1440:
                            sidebar_text = page.inner_text("aside") if page.locator("aside").count() > 0 else ""
                            mbo_count = sidebar_text.count("목표관리") + sidebar_text.count("MBO")
                            inv_count = sidebar_text.count("재고")
                            if mbo_count > 0 or inv_count > 0:
                                gate_results["check_h_unimplemented_routes"]["mbo_found"] += mbo_count
                                gate_results["check_h_unimplemented_routes"]["inventory_found"] += inv_count
                                gate_results["check_h_unimplemented_routes"]["pass"] = False

                    ctx.close()
            browser.close()
    finally:
        if server_proc:
            print("[*] Terminating vite preview process...")
            server_proc.kill()

    # Summarize Results
    gate_results["screenshots_count"] = len(captured_shots)
    gate_results["check_a_contrast"]["violations_count"] = len(gate_results["check_a_contrast"]["violations"])
    if gate_results["check_a_contrast"]["violations_count"] > 0:
        gate_results["check_a_contrast"]["pass"] = False
    
    if len(gate_results["console_errors"]) > 0:
        gate_results["overall_pass"] = False

    for k in ["check_a_contrast", "check_b_theme", "check_c_watermark", "check_d_fake_branches", 
              "check_e_sidebar_search", "check_f_api_key_relocation", "check_g_marketing_consents", 
              "check_h_unimplemented_routes"]:
        if not gate_results[k]["pass"]:
            gate_results["overall_pass"] = False

    # Save gate_results.json
    results_path = os.path.join(script_dir, 'gate_results.json')
    with open(results_path, 'w', encoding='utf-8') as f:
        json.dump(gate_results, f, ensure_ascii=False, indent=2)
    print(f"[*] Gate results written to: {results_path}")

    # Generate contact sheet
    contact_sheet_path = os.path.join(script_dir, 'contact_admin.png')
    generate_contact_sheet(captured_shots, contact_sheet_path)

    print("\n" + "="*50)
    print("GATE VALIDATION SUMMARY:")
    print(f"  (a) WCAG Contrast Violations: {gate_results['check_a_contrast']['violations_count']} -> {'PASS' if gate_results['check_a_contrast']['pass'] else 'FAIL'}")
    print(f"  (b) Theme Luminance: Light={gate_results['check_b_theme']['light_luminance']}, Dark={gate_results['check_b_theme']['dark_luminance']} -> {'PASS' if gate_results['check_b_theme']['pass'] else 'FAIL'}")
    print(f"  (c) Watermark Opacity: Admin={gate_results['check_c_watermark']['admin_opacity']}, Consents={gate_results['check_c_watermark']['consents_opacity']} -> {'PASS' if gate_results['check_c_watermark']['pass'] else 'FAIL'}")
    print(f"  (d) Fake Branches Count: {len(gate_results['check_d_fake_branches']['fake_found'])} -> {'PASS' if gate_results['check_d_fake_branches']['pass'] else 'FAIL'}")
    print(f"  (e) Sidebar Search Guard: -> {'PASS' if gate_results['check_e_sidebar_search']['pass'] else 'FAIL'}")
    print(f"  (f) API Key Relocation: System={gate_results['check_f_api_key_relocation']['system_keys']}, Dev={gate_results['check_f_api_key_relocation']['dev_keys']} -> {'PASS' if gate_results['check_f_api_key_relocation']['pass'] else 'FAIL'}")
    print(f"  (g) Marketing Consents Night-Free: Night={gate_results['check_g_marketing_consents']['night_count']}, Header={gate_results['check_g_marketing_consents']['has_header']} -> {'PASS' if gate_results['check_g_marketing_consents']['pass'] else 'FAIL'}")
    print(f"  (h) Unimplemented Sidebar Routes: MBO={gate_results['check_h_unimplemented_routes']['mbo_found']}, Inv={gate_results['check_h_unimplemented_routes']['inventory_found']} -> {'PASS' if gate_results['check_h_unimplemented_routes']['pass'] else 'FAIL'}")
    print(f"  Total Screenshots: {gate_results['screenshots_count']} (required: >= 24)")
    print(f"  Console Errors: {len(gate_results['console_errors'])}")
    print(f"  OVERALL RESULT: {'PASS' if gate_results['overall_pass'] else 'FAIL'}")
    print("="*50 + "\n")

    if not gate_results["overall_pass"] or len(captured_shots) < 24:
        sys.exit(1)
    sys.exit(0)

if __name__ == '__main__':
    main()
