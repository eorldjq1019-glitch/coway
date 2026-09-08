import asyncio, os, subprocess, time, json, re
from playwright.async_api import async_playwright
ROOT = r"C:/tmp/cw-wt17a/customer-home"; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "real"); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen(["npx.cmd", "vite", "preview", "--outDir", "../dist/public", "--port", "4187", "--strictPort"], cwd=ROOT + "/client", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(10)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome"); res = {}
        for housing in ("원룸", "다가구"):
            ctx = await b.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True, device_scale_factor=2)
            pg = await ctx.new_page(); errs = []
            pg.on("console", lambda m: errs.append(m.text[:100]) if m.type == "error" else None)
            await pg.goto("http://localhost:4187/", wait_until="networkidle"); await pg.wait_for_timeout(1500)
            chips = pg.locator(".housing-chip, [class*=housing] button")
            for i in range(await chips.count()):
                if housing in (await chips.nth(i).inner_text()): await chips.nth(i).click(); break
            await pg.wait_for_timeout(2000)
            await pg.locator(".view-toggle-btn").first.click(); await pg.wait_for_timeout(1500)
            for target in ("비데", "인덕션", "정수기"):
                bar = pg.locator(".showroom-bottom-dock-nav button, [class*=dock] button")
                for i in range(await bar.count()):
                    if target in (await bar.nth(i).inner_text()): await bar.nth(i).click(); break
                await pg.wait_for_timeout(2500)
                await pg.screenshot(path=f"{OUT}/{housing}-{target}.png")
                info = await pg.evaluate("""() => { const img=document.querySelector('.realscene-product-img'); if(!img) return null; return {src: (img.currentSrc||img.src).split('/').pop(), nat: img.naturalWidth, h: Math.round(img.getBoundingClientRect().height)} }""")
                res[f"{housing}-{target}"] = info
            res[f"{housing}-console"] = errs[:5]
            await ctx.close()
        await b.close(); print(json.dumps(res, ensure_ascii=False))
asyncio.run(main()); srv.terminate()
