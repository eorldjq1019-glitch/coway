import os
import time
from playwright.sync_api import sync_playwright

CURRENT_DIR = os.path.abspath(os.path.dirname(__file__))
TESTBED_PATH = os.path.join(CURRENT_DIR, "testbed.html").replace("\\", "/")

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)

    # 1. Export Dialog (375x812)
    print("Capturing screenshot-1-export-dialog.png...")
    ctx1 = browser.new_context(viewport={"width": 375, "height": 812}, device_scale_factor=2)
    page1 = ctx1.new_page()
    page1.goto(f"file:///{TESTBED_PATH}?mode=modal")
    time.sleep(0.5)
    page1.screenshot(path=os.path.join(CURRENT_DIR, "screenshot-1-export-dialog.png"))
    ctx1.close()

    # 2. Result Dialog with Password & URL (375x812)
    print("Capturing screenshot-2-result-dialog.png...")
    ctx2 = browser.new_context(viewport={"width": 375, "height": 812}, device_scale_factor=2)
    page2 = ctx2.new_page()
    page2.goto(f"file:///{TESTBED_PATH}?mode=result")
    time.sleep(0.5)
    page2.screenshot(path=os.path.join(CURRENT_DIR, "screenshot-2-result-dialog.png"))
    ctx2.close()

    browser.close()
    print("Screenshots captured successfully!")
