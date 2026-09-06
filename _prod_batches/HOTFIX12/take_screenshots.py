import os
import time
from playwright.sync_api import sync_playwright

CURRENT_DIR = os.path.abspath(os.path.dirname(__file__))
TESTBED_PATH = os.path.join(CURRENT_DIR, "testbed.html").replace("\\", "/")
FILE_URL = f"file:///{TESTBED_PATH}"

print(f"Loading {FILE_URL}...")

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    
    # 1. Mobile Top Screenshot (375x812)
    print("Capturing mobile top...")
    context_mobile = browser.new_context(
        viewport={"width": 375, "height": 812},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
    )
    page_m = context_mobile.new_page()
    page_m.goto(FILE_URL)
    page_m.wait_for_selector(".admin-drawer-panel")
    time.sleep(1)
    page_m.screenshot(path=os.path.join(CURRENT_DIR, "screenshot-mobile-top.png"))
    print("Saved screenshot-mobile-top.png")

    # 2. Mobile Bottom Screenshot (scrolled inside drawer body)
    print("Capturing mobile bottom...")
    page_m.evaluate("""() => {
        const bodyEl = document.querySelector('.admin-drawer-body');
        if (bodyEl) {
            bodyEl.scrollTop = bodyEl.scrollHeight;
        }
    }""")
    time.sleep(1)
    page_m.screenshot(path=os.path.join(CURRENT_DIR, "screenshot-mobile-bottom.png"))
    print("Saved screenshot-mobile-bottom.png")
    context_mobile.close()

    # 3. Desktop Screenshot (1280x800)
    print("Capturing desktop...")
    context_desktop = browser.new_context(
        viewport={"width": 1280, "height": 800},
        device_scale_factor=1,
        is_mobile=False,
    )
    page_d = context_desktop.new_page()
    page_d.goto(FILE_URL)
    page_d.wait_for_selector(".admin-drawer-panel")
    time.sleep(1)
    page_d.screenshot(path=os.path.join(CURRENT_DIR, "screenshot-desktop.png"))
    print("Saved screenshot-desktop.png")
    context_desktop.close()

    browser.close()
    print("All screenshots captured successfully!")
