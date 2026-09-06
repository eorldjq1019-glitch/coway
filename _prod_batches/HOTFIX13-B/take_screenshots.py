import os
import time
from playwright.sync_api import sync_playwright

CURRENT_DIR = os.path.abspath(os.path.dirname(__file__))

PRESIDENT_HTML = os.path.join(CURRENT_DIR, "testbed-president.html").replace("\\", "/")
MANAGER_HTML = os.path.join(CURRENT_DIR, "testbed-manager.html").replace("\\", "/")

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)

    # 1. President view (375px) with CSV export button
    context_pres = browser.new_context(
        viewport={"width": 375, "height": 812},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
    )
    page_pres = context_pres.new_page()
    page_pres.goto(f"file:///{PRESIDENT_HTML}")
    page_pres.wait_for_selector(".export-btn")
    time.sleep(1)
    page_pres.screenshot(path=os.path.join(CURRENT_DIR, "screenshot-president-375.png"))
    print("Saved screenshot-president-375.png")
    context_pres.close()

    # 2. Manager view (375px) with CSV export button hidden
    context_mgr = browser.new_context(
        viewport={"width": 375, "height": 812},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
    )
    page_mgr = context_mgr.new_page()
    page_mgr.goto(f"file:///{MANAGER_HTML}")
    page_mgr.wait_for_selector(".scope-toggle")
    time.sleep(1)
    page_mgr.screenshot(path=os.path.join(CURRENT_DIR, "screenshot-manager-375.png"))
    print("Saved screenshot-manager-375.png")
    context_mgr.close()

    browser.close()
    print("Screenshots captured successfully!")
