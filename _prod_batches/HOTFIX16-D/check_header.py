import os
import sys
import json
import time
import socket
import re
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

def parse_color(color_str):
    m = re.match(r'rgba?\((\d+),\s*(\d+),\s*(\d+)', color_str)
    if m:
        return (int(m.group(1)), int(m.group(2)), int(m.group(3)))
    if color_str.startswith('#'):
        h = color_str.lstrip('#')
        if len(h) == 6:
            return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
        elif len(h) == 3:
            return tuple(int(c*2, 16) for c in h)
    return (91, 112, 131)

def relative_luminance(rgb):
    def channel_l(c):
        c_norm = c / 255.0
        return c_norm / 12.92 if c_norm <= 0.03928 else ((c_norm + 0.055) / 1.055) ** 2.4
    r, g, b = rgb
    return 0.2126 * channel_l(r) + 0.7152 * channel_l(g) + 0.0722 * channel_l(b)

def calc_contrast_ratio(rgb1, rgb2):
    l1 = relative_luminance(rgb1)
    l2 = relative_luminance(rgb2)
    lighter = max(l1, l2)
    darker = min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.abspath(os.path.join(script_dir, '..', '..'))
    partners_dir = os.path.join(repo_root, 'partners-recruiting')
    shots_dir = os.path.join(script_dir, 'shots')
    os.makedirs(shots_dir, exist_ok=True)
    report_path = os.path.join(script_dir, 'REPORT.md')

    port = 4181
    if is_port_in_use(port):
        kill_port_process(port)
        time.sleep(1)

    logs = []
    def log_msg(m=""):
        print(m)
        logs.append(m)

    log_msg(f'[*] Starting vite preview on port {port}...')
    server_proc = subprocess.Popen(
        f'npx vite preview --port {port} --strictPort',
        cwd=partners_dir,
        shell=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE
    )

    url = f'http://127.0.0.1:{port}/'
    if not wait_for_server(url, timeout=25):
        log_msg(f'[FAIL] Server failed to start on {url}')
        try:
            server_proc.kill()
        except Exception:
            pass
        sys.exit(1)

    log_msg('[*] Server is up and ready.')

    errors = []
    results = []
    screenshots_taken = []

    viewports = [
        {'name': 'Mobile', 'width': 375, 'height': 812, 'shot': 'm375.png', 'is_mobile': True},
        {'name': 'Tablet', 'width': 768, 'height': 1024, 'shot': 't768.png', 'is_mobile': False},
        {'name': 'Desktop', 'width': 1280, 'height': 800, 'shot': 'd1280.png', 'is_mobile': False},
    ]

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            for vp in viewports:
                vp_name = vp['name']
                w, h = vp['width'], vp['height']
                shot_name = vp['shot']
                log_msg(f'\n[*] Checking {vp_name} ({w}x{h})...')

                context = browser.new_context(
                    viewport={'width': w, 'height': h},
                    is_mobile=vp['is_mobile']
                )
                page = context.new_page()
                page.goto(url, wait_until='networkidle')
                page.wait_for_timeout(500)

                nav_loc = page.locator('nav[aria-label="주요 내비게이션"]')
                if nav_loc.count() == 0:
                    errors.append(f'{vp_name}: nav[aria-label="주요 내비게이션"] not found')
                    context.close()
                    continue

                # 1. Height check (56~60px)
                nav_box = nav_loc.bounding_box()
                nav_h = nav_box['height'] if nav_box else 0
                h_pass = 55.5 <= nav_h <= 60.5
                if not h_pass:
                    errors.append(f'{vp_name}: nav height {nav_h:.1f}px not in 56~60px')

                # 2. Child overflow check (scrollWidth <= clientWidth)
                nav_widths = nav_loc.evaluate('el => ({ scroll: el.scrollWidth, client: el.clientWidth })')
                overflow_pass = nav_widths['scroll'] <= nav_widths['client']
                if not overflow_pass:
                    errors.append(f'{vp_name}: nav overflow detected (scrollWidth={nav_widths["scroll"]} > clientWidth={nav_widths["client"]})')

                child_overflows = nav_loc.evaluate('''el => {
                    const navRect = el.getBoundingClientRect();
                    const bad = [];
                    for (const ch of el.children) {
                        const r = ch.getBoundingClientRect();
                        if (r.left < navRect.left - 2 || r.right > navRect.right + 2) {
                            bad.push({
                                tag: ch.tagName,
                                cls: ch.className,
                                left: Math.round(r.left),
                                right: Math.round(r.right),
                                navLeft: Math.round(navRect.left),
                                navRight: Math.round(navRect.right)
                            });
                        }
                    }
                    return bad;
                }''')
                if child_overflows:
                    for bo in child_overflows:
                        errors.append(f"{vp_name}: Child {bo['tag']} extends out of nav: child[{bo['left']}, {bo['right']}] vs nav[{bo['navLeft']}, {bo['navRight']}]")

                # 3. Logo naturalWidth > 0
                logo_loc = page.locator('nav img[alt="코웨이"]')
                if logo_loc.count() == 0:
                    errors.append(f'{vp_name}: Logo img[alt="코웨이"] not found')
                    logo_pass = False
                    natural_w = 0
                else:
                    logo_stats = logo_loc.evaluate('el => ({ naturalWidth: el.naturalWidth, complete: el.complete })')
                    natural_w = logo_stats['naturalWidth']
                    logo_pass = natural_w > 0 and logo_stats['complete']
                    if not logo_pass:
                        errors.append(f"{vp_name}: Logo naturalWidth is {natural_w} (complete={logo_stats['complete']})")

                # 4. Tab unselected color contrast >= 4.5
                unselected_tab = page.locator('nav [role="tab"][aria-selected="false"]')
                if unselected_tab.count() == 0:
                    unselected_tab = page.locator('nav [role="tab"]:nth-child(2)')

                tab_colors = unselected_tab.evaluate('''el => {
                    const cs = window.getComputedStyle(el);
                    const parentCs = window.getComputedStyle(el.parentElement);
                    return {
                        color: cs.color,
                        bg: cs.backgroundColor,
                        parentBg: parentCs.backgroundColor
                    };
                }''')
                text_rgb = parse_color(tab_colors['color'])
                bg_rgb = parse_color(tab_colors['parentBg']) if tab_colors['parentBg'] and 'rgb' in tab_colors['parentBg'] else (241, 245, 249)
                ratio = calc_contrast_ratio(text_rgb, bg_rgb)
                ratio_pass = ratio >= 4.5
                if not ratio_pass:
                    errors.append(f"{vp_name}: Unselected tab contrast ratio {ratio:.2f} < 4.5 (color={tab_colors['color']}, bg={tab_colors['parentBg']})")

                # 5. CTA button height >= 36
                cta_loc = page.locator('nav a.rainbow-outline')
                if cta_loc.count() == 0:
                    errors.append(f'{vp_name}: Rainbow CTA link (.rainbow-outline) not found')
                    cta_h = 0
                    cta_pass = False
                else:
                    cta_box = cta_loc.bounding_box()
                    cta_h = cta_box['height'] if cta_box else 0
                    cta_pass = cta_h >= 35.5
                    if not cta_pass:
                        errors.append(f'{vp_name}: CTA button height {cta_h:.1f}px < 36px')

                shot_path = os.path.join(shots_dir, shot_name)
                page.screenshot(path=shot_path)
                screenshots_taken.append(shot_name)

                res = {
                    'viewport': f'{vp_name} ({w}x{h})',
                    'nav_height': f'{nav_h:.1f}px',
                    'nav_height_pass': h_pass,
                    'scroll_width': nav_widths['scroll'],
                    'client_width': nav_widths['client'],
                    'overflow_pass': overflow_pass and len(child_overflows) == 0,
                    'logo_natural_width': natural_w,
                    'logo_pass': logo_pass,
                    'tab_unselected_color': tab_colors['color'],
                    'tab_contrast_ratio': f'{ratio:.2f}:1',
                    'contrast_pass': ratio_pass,
                    'cta_height': f'{cta_h:.1f}px',
                    'cta_pass': cta_pass,
                    'screenshot': shot_name
                }
                results.append(res)
                log_msg(f"  - Nav Height: {nav_h:.1f}px ({'PASS' if h_pass else 'FAIL'})")
                log_msg(f"  - Overflow: scroll={nav_widths['scroll']}, client={nav_widths['client']} ({'PASS' if overflow_pass else 'FAIL'})")
                log_msg(f"  - Logo naturalWidth: {natural_w} ({'PASS' if logo_pass else 'FAIL'})")
                log_msg(f"  - Tab Contrast: {ratio:.2f}:1 ({'PASS' if ratio_pass else 'FAIL'})")
                log_msg(f"  - CTA Height: {cta_h:.1f}px ({'PASS' if cta_pass else 'FAIL'})")
                log_msg(f"  - Shot: {shot_name}")

                context.close()

            browser.close()

    finally:
        print('\n[*] Terminating server...')
        try:
            kill_port_process(port)
            server_proc.terminate()
            server_proc.kill()
        except Exception:
            pass

    is_success = len(errors) == 0

    log_msg('\n' + '='*50)
    log_msg(f"Verification Result: {'PASS' if is_success else 'FAIL'}")
    log_msg(f"Report written to: {report_path}")
    log_msg(f"Screenshots: {', '.join(screenshots_taken)}")
    if not is_success:
        log_msg('\nErrors encountered:')
        for err in errors:
            log_msg(f"  - {err}")
    else:
        log_msg('All header design criteria & gates verified successfully!')

    report_content = f"""# HOTFIX16-D — Header Brand Redesign Verification Report

- Status: {'PASS' if is_success else 'FAIL'}
- Browser: Chromium (channel="chrome")
- Timestamp: {time.strftime('%Y-%m-%d %H:%M:%S')}
- Total Screenshots: {len(screenshots_taken)} / 3

## 1. Summary by Viewport

| Viewport | Nav Height (56~60) | Overflow Check | Logo naturalWidth (>0) | Tab Contrast (>=4.5) | CTA Height (>=36) |
|---|---|---|---|---|---|
"""
    for r in results:
        h_status = 'PASS' if r['nav_height_pass'] else 'FAIL'
        ov_status = 'PASS' if r['overflow_pass'] else 'FAIL'
        logo_status = 'PASS' if r['logo_pass'] else 'FAIL'
        cont_status = 'PASS' if r['contrast_pass'] else 'FAIL'
        cta_status = 'PASS' if r['cta_pass'] else 'FAIL'
        h_str = f"{r['nav_height']} ({h_status})"
        ov_str = f"scroll={r['scroll_width']}/client={r['client_width']} ({ov_status})"
        logo_str = f"{r['logo_natural_width']}px ({logo_status})"
        cont_str = f"{r['tab_contrast_ratio']} ({cont_status})"
        cta_str = f"{r['cta_height']} ({cta_status})"
        report_content += f"| {r['viewport']} | {h_str} | {ov_str} | {logo_str} | {cont_str} | {cta_str} |\n"

    raw_output_text = "\n".join(logs)
    report_content += f"""
## 2. Screenshots
{chr(10).join(f"- `{s}`" for s in screenshots_taken)}

## 3. Errors
{'None' if is_success else chr(10).join(f"- {e}" for e in errors)}

## 4. Raw check_header.py Output
```text
{raw_output_text}
```
"""

    with open(report_path, 'w', encoding='utf-8') as f:
        f.write(report_content)

    if not is_success:
        sys.exit(1)
    else:
        sys.exit(0)

if __name__ == '__main__':
    main()

