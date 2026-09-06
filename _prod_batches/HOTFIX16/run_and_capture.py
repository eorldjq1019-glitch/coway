import os
import sys
import time
import subprocess
import json
import urllib.request
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BATCH_DIR = os.path.join(ROOT, "_prod_batches", "HOTFIX16")
PARTNERS_DIR = os.path.join(ROOT, "partners-recruiting")
CUSTOMER_ENV = os.path.join(ROOT, "customer-home", ".env")

def load_env(env_path):
    env = os.environ.copy()
    if os.path.exists(env_path):
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip()
    return env

def generate_valid_service_account():
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pem = key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption()
    ).decode("utf-8")
    sa = {
        "type": "service_account",
        "project_id": "coway-2026",
        "private_key_id": "mock-dev-key",
        "private_key": pem,
        "client_email": "mock-dev@coway-2026.iam.gserviceaccount.com",
        "client_id": "123456789012345678901",
        "auth_uri": "https://accounts.google.com/o/oauth2/auth",
        "token_uri": "https://oauth2.googleapis.com/token"
    }
    return json.dumps(sa)

import base64

def capture_png(page, path):
    try:
        cdp = page.context.new_cdp_session(page)
        res = cdp.send("Page.captureScreenshot", {"format": "png"})
        cdp.detach()
        with open(path, "wb") as f:
            f.write(base64.b64decode(res["data"]))
    except Exception:
        page.screenshot(path=path, timeout=10000)

def wait_for_server(url, timeout=45):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as res:
                if res.status == 200:
                    print(f"Server is ready at {url}!")
                    return True
        except Exception:
            time.sleep(1)
    return False

def main():
    env = load_env(CUSTOMER_ENV)
    env["PORT"] = "3005"
    env["NODE_ENV"] = "development"
    env["VITE_FIREBASE_PROJECT_ID"] = "coway-2026"
    env["FIREBASE_SERVICE_ACCOUNT_JSON"] = generate_valid_service_account()
    
    print("Starting dev server on port 3005...")
    server_proc = subprocess.Popen(
        ["cmd.exe", "/c", "npx tsx server/_core/index.ts"],
        cwd=PARTNERS_DIR,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        encoding="utf-8",
        errors="replace"
    )
    
    try:
        if not wait_for_server("http://localhost:3005", timeout=45):
            print("Dev server failed to start within 45s!")
            if server_proc.poll() is not None:
                out, err = server_proc.communicate()
                print("Stdout:", out)
                print("Stderr:", err)
            sys.exit(1)
        
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="msedge", headless=True)
            
            # 1. 375x812 Viewport
            mobile_context = browser.new_context(viewport={"width": 375, "height": 812})
            mobile_page = mobile_context.new_page()
            mobile_page.goto("http://localhost:3005", wait_until="domcontentloaded")
            mobile_page.wait_for_selector('[data-testid="hero-scroll-track"]')
            
            metrics = mobile_page.evaluate("""() => {
                const track = document.querySelector('[data-testid="hero-scroll-track"]');
                return {
                    top: track.offsetTop,
                    height: track.offsetHeight,
                    vh: window.innerHeight
                };
            }""")
            print("Mobile track metrics:", metrics)
            top = metrics["top"]
            scrollable = metrics["height"] - metrics["vh"]
            
            # Progress 0 screenshot
            mobile_page.evaluate(f"window.scrollTo(0, {top})")
            time.sleep(1.5)
            p0_path = os.path.join(BATCH_DIR, "screenshot-375-progress-0.png")
            capture_png(mobile_page, p0_path)
            print(f"Saved {p0_path}")
            
            # Progress 0.35 screenshot
            scroll_035 = top + (scrollable * 0.35)
            mobile_page.evaluate(f"window.scrollTo(0, {scroll_035})")
            time.sleep(1.5)
            p035_path = os.path.join(BATCH_DIR, "screenshot-375-progress-0.35.png")
            capture_png(mobile_page, p035_path)
            print(f"Saved {p035_path}")
            
            # Progress 0.7 screenshot
            scroll_07 = top + (scrollable * 0.7)
            mobile_page.evaluate(f"window.scrollTo(0, {scroll_07})")
            time.sleep(1.5)
            p07_path = os.path.join(BATCH_DIR, "screenshot-375-progress-0.7.png")
            capture_png(mobile_page, p07_path)
            print(f"Saved {p07_path}")
            
            # 100-frame rAF frame time evaluation
            bench = mobile_page.evaluate("""async (dist) => {
                const frameTimes = [];
                let lastTime = performance.now();
                for (let i = 0; i < 100; i++) {
                    await new Promise(resolve => requestAnimationFrame(resolve));
                    const now = performance.now();
                    frameTimes.push(now - lastTime);
                    lastTime = now;
                    window.scrollTo(0, (i / 100) * dist);
                }
                const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
                return {
                    frames: frameTimes.length,
                    avgFrameTimeMs: avg,
                    minFrameTimeMs: Math.min(...frameTimes),
                    maxFrameTimeMs: Math.max(...frameTimes),
                    effectiveFps: 1000 / avg
                };
            }""", scrollable)
            print("Mobile rAF benchmark:", bench)
            
            # 2. 1280x800 Desktop Viewport (resize existing page)
            mobile_page.set_viewport_size({"width": 1280, "height": 800})
            mobile_page.evaluate("window.scrollTo(0, 0)")
            time.sleep(1.5)
            
            rainbow_info = mobile_page.evaluate("""() => {
                const el = document.querySelector('.rainbow-word');
                if (!el) return null;
                const cs = window.getComputedStyle(el);
                return {
                    text: el.textContent,
                    display: cs.display,
                    paddingBottom: cs.paddingBottom,
                    marginBottom: cs.marginBottom,
                    lineHeight: cs.lineHeight
                };
            }""")
            print("Rainbow info:", rainbow_info)
            
            d_path = os.path.join(BATCH_DIR, "screenshot-1280-hero.png")
            capture_png(mobile_page, d_path)
            print(f"Saved {d_path}")
            
            mobile_context.close()
            browser.close()
            
            with open(os.path.join(BATCH_DIR, "bench_data.json"), "w", encoding="utf-8") as f:
                json.dump({"benchmark": bench, "rainbow": rainbow_info}, f, indent=2)
            
            print("All screenshots and benchmarks completed successfully!")
    finally:
        print("Terminating server process...")
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(server_proc.pid)], capture_output=True)

if __name__ == "__main__":
    main()
