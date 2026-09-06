import os
import time
from playwright.sync_api import sync_playwright

CURRENT_DIR = os.path.abspath(os.path.dirname(__file__))
TESTBED_PATH = os.path.join(CURRENT_DIR, "testbed.html").replace("\\", "/")

with sync_playwright() as p:
    try:
        browser = p.chromium.launch(channel="msedge", headless=True)
    except Exception:
        browser = p.chromium.launch(headless=True)

    # 1. Collapsed View (375x812)
    print("Capturing collapsed.png (375px)...")
    ctx1 = browser.new_context(viewport={"width": 375, "height": 812}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page1 = ctx1.new_page()
    page1.goto(f"file:///{TESTBED_PATH}?mode=collapsed")
    page1.wait_for_selector("#consent-accordion-root")
    time.sleep(1)
    page1.screenshot(path=os.path.join(CURRENT_DIR, "collapsed.png"))
    ctx1.close()
    print("Saved collapsed.png")

    # 2. Expanded View (375px)
    print("Capturing expanded.png (375px)...")
    ctx2 = browser.new_context(viewport={"width": 375, "height": 812}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page2 = ctx2.new_page()
    page2.goto(f"file:///{TESTBED_PATH}?mode=expanded")
    page2.wait_for_selector("#consent-accordion-root")
    time.sleep(1)
    page2.screenshot(path=os.path.join(CURRENT_DIR, "expanded.png"), full_page=True)
    ctx2.close()
    print("Saved expanded.png")

    browser.close()
    print("All screenshots generated successfully!")
