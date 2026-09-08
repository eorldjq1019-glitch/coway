import asyncio, json, os, subprocess, time, urllib.request
from playwright.async_api import async_playwright

ROOT = r"C:/tmp/cw-wt17a/customer-home"
PORT = 4199
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "verify_zoom")
os.makedirs(OUT, exist_ok=True)
R2 = "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev"
FULL = R2 + "/products/bidet/p-0dbd02b5/BAS38-C_c-11e4ce.full.webp"

def wait_server(url, timeout=60):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False

PUBLISHED = {"result": {"data": {"json": {"items": [{
    "id": "bidet-1", "slug": "bidet", "category": "비데", "name": "더블케어 비데 플러스",
    "modelCode": "BAS38-C", "monthlyFee": 31900, "thumbUrl": FULL, "imageUrl": FULL,
    "variants": [{"id": "v1", "modelCode": "BAS38-C", "colorName": "화이트", "thumbUrl": FULL, "imageUrl": FULL}]}],
    "total": 1}}}}

async def main():
    srv = subprocess.Popen(f"npx.cmd vite preview --port {PORT} --strictPort", cwd=ROOT, shell=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        url = f"http://localhost:{PORT}/"
        if not wait_server(url):
            print("preview 서버 기동 실패"); return
        async with async_playwright() as p:
            b = await p.chromium.launch(channel="chrome")
            ctx = await b.new_context(viewport={"width": 375, "height": 812}, is_mobile=True,
                                      has_touch=True, device_scale_factor=3)
            pg = await ctx.new_page()
            async def handle_trpc(route, request):
                if "products.published" in request.url:
                    await route.fulfill(status=200, content_type="application/json", body=json.dumps(PUBLISHED))
                else:
                    await route.continue_()
            await pg.route("**/api/trpc/**", handle_trpc)
            await pg.goto(url, wait_until="networkidle"); await pg.wait_for_timeout(1500)
            chips = pg.locator(".housing-chip, [class*=housing] button")
            for i in range(await chips.count()):
                if "원룸" in (await chips.nth(i).inner_text()):
                    await chips.nth(i).click(); break
            await pg.wait_for_timeout(2500)
            tg = pg.locator("button:has-text('실사 뷰')")
            if await tg.count():
                await tg.first.click(); await pg.wait_for_timeout(2500)
            bar = pg.locator(".showroom-bottom-dock-nav button, [class*=dock] button")
            for i in range(await bar.count()):
                if "비데" in (await bar.nth(i).inner_text()):
                    await bar.nth(i).click(); break
            await pg.wait_for_timeout(2500)
            probe = """() => { const i=document.querySelector('.realscene-product-img'); if(!i) return null;
              const w=i.closest('.realscene-zoom-wrapper');
              return {styleW: i.style.width, rectW: Math.round(i.getBoundingClientRect().width),
                      natural: i.naturalWidth, imgT: getComputedStyle(i).transform,
                      wrapT: w? getComputedStyle(w).transform : null,
                      src: (i.currentSrc||i.src).split('/').pop()}; }"""
            before = await pg.evaluate(probe)
            await pg.screenshot(path=f"{OUT}/before.png")
            box = await pg.locator("[data-testid='realscene-stage']").bounding_box()
            cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
            await pg.mouse.move(cx, cy)
            for _ in range(25):
                await pg.mouse.wheel(0, -120); await pg.wait_for_timeout(30)
            await pg.wait_for_timeout(700)
            after_wheel = await pg.evaluate(probe)
            await pg.screenshot(path=f"{OUT}/after_wheel.png")
            print(json.dumps({"before": before, "after_wheel": after_wheel}, ensure_ascii=False, indent=1))
            await b.close()
    finally:
        subprocess.call(f"taskkill /F /T /PID {srv.pid}", shell=True,
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

asyncio.run(main())
