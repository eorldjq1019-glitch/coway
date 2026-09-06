import os
import time
from playwright.sync_api import sync_playwright

CURRENT_DIR = os.path.abspath(os.path.dirname(__file__))
TESTBED_PATH = os.path.join(CURRENT_DIR, "testbed.html").replace("\\", "/")

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    
    # 1. Watermark Drawer (375x812)
    print("Capturing screenshot-1-watermark-drawer.png...")
    ctx1 = browser.new_context(viewport={"width": 375, "height": 812}, device_scale_factor=2)
    page1 = ctx1.new_page()
    page1.goto(f"file:///{TESTBED_PATH}")
    page1.wait_for_selector(".admin-drawer-panel")
    time.sleep(0.5)
    page1.screenshot(path=os.path.join(CURRENT_DIR, "screenshot-1-watermark-drawer.png"))
    ctx1.close()

    # 2. Hold Revealed (375x812)
    print("Capturing screenshot-2-hold-revealed.png...")
    ctx2 = browser.new_context(viewport={"width": 375, "height": 812}, device_scale_factor=2)
    page2 = ctx2.new_page()
    page2.goto(f"file:///{TESTBED_PATH}?mode=revealed")
    page2.wait_for_selector(".admin-drawer-panel")
    time.sleep(0.5)
    page2.screenshot(path=os.path.join(CURRENT_DIR, "screenshot-2-hold-revealed.png"))
    ctx2.close()

    # 3. Tab Blur Guard (375x812)
    print("Capturing screenshot-3-tab-blur-guard.png...")
    ctx3 = browser.new_context(viewport={"width": 375, "height": 812}, device_scale_factor=2)
    page3 = ctx3.new_page()
    page3.goto(f"file:///{TESTBED_PATH}?mode=blur")
    page3.wait_for_selector(".admin-drawer-panel")
    time.sleep(0.5)
    page3.screenshot(path=os.path.join(CURRENT_DIR, "screenshot-3-tab-blur-guard.png"))
    ctx3.close()

    browser.close()
    print("All 3 screenshots saved successfully!")
