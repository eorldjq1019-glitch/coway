import os
import sys
import time
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

WORKSPACE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
DIST_DIR = os.path.join(WORKSPACE_DIR, "customer-home", "dist", "public")
OUTPUT_DIR = os.path.abspath(os.path.dirname(__file__))

class SPAHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST_DIR, **kwargs)

    def do_GET(self):
        path = self.translate_path(self.path)
        if not os.path.exists(path) and not os.path.splitext(self.path)[1]:
            self.path = "/index.html"
        return super().do_GET()

    def log_message(self, format, *args):
        pass

def start_server():
    server = ThreadingHTTPServer(("127.0.0.1", 3000), SPAHandler)
    server.serve_forever()

t = threading.Thread(target=start_server, daemon=True)
t.start()
time.sleep(1)

console_logs = []
page_errors = []

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context(
        viewport={"width": 375, "height": 812},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
    )
    page = context.new_page()

    page.on("console", lambda msg: console_logs.append(f"[{msg.type}] {msg.text}"))
    page.on("pageerror", lambda err: page_errors.append(str(err)))

    rooms = [
        ("studio", "studio", 0),
        ("tworoom", "tworoom", 1),
        ("apt84", "84a", 2),
    ]

    for room_id, key_name, card_idx in rooms:
        print(f"Navigating to home to capture {room_id} ({key_name})...")
        page.goto("http://127.0.0.1:3000/", wait_until="networkidle")
        page.wait_for_selector(".housing-cards-row", timeout=10000)

        # Click the card corresponding to room_id
        cards = page.query_selector_all(".housing-plan-card")
        cards[card_idx].click()

        # Wait for floorplan stage to appear
        page.wait_for_selector(".floorplan-stage", timeout=10000)
        page.wait_for_selector(".floorplan-img", timeout=10000)

        # Wait for all badges and legend chips to appear
        page.wait_for_selector(".scene-placed-product-badge", timeout=10000)
        page.wait_for_selector(".floorplan-legend-chip", timeout=10000)

        # Wait for images to complete loading
        page.evaluate("""
            () => {
                const imgs = Array.from(document.querySelectorAll('img'));
                return Promise.all(imgs.map(img => {
                    if (img.complete) return Promise.resolve();
                    return new Promise(resolve => {
                        img.onload = resolve;
                        img.onerror = resolve;
                    });
                }));
            }
        """)

        time.sleep(2.0)  # Allow fade-in animation and CSS render to finish

        # Save screenshot
        path1 = os.path.join(OUTPUT_DIR, f"screenshot-{key_name}-375px.png")
        page.screenshot(path=path1)
        print(f"Saved screenshot to {path1} ({os.path.getsize(path1)} bytes)")
        
        bg_img = page.query_selector(".floorplan-img")
        bg_src = bg_img.get_attribute("src") if bg_img else "None"
        badges = [b.inner_text() for b in page.query_selector_all(".scene-placed-product-badge")]
        chips = [c.inner_text().replace('\n', ' ') for c in page.query_selector_all(".floorplan-legend-chip")]
        print(f"Room {key_name} background: {bg_src}")
        print(f"Room {key_name} badges: {badges}")
        print(f"Room {key_name} legend chips: {chips}")

    browser.close()

print("All screenshots captured successfully.")
