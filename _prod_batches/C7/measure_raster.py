import asyncio, os, json
from playwright.async_api import async_playwright
URL = "https://eorldjq1019-glitch-coway-4dsk.vercel.app/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        ctx = await b.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True, device_scale_factor=3)
        pg = await ctx.new_page(); await pg.goto(URL, wait_until="networkidle"); await pg.wait_for_timeout(1500)
        chips = pg.locator(".housing-chip, [class*=housing] button")
        for i in range(await chips.count()):
            if "원룸" in (await chips.nth(i).inner_text()): await chips.nth(i).click(); break
        await pg.wait_for_timeout(3000)
        await pg.locator("button:has-text('실사 뷰')").first.click(); await pg.wait_for_timeout(1500)
        bar = pg.locator(".showroom-bottom-dock-nav button, [class*=dock] button")
        for i in range(await bar.count()):
            if "비데" in (await bar.nth(i).inner_text()): await bar.nth(i).click(); break
        await pg.wait_for_timeout(3000)
        info = await pg.evaluate("""() => { const i=document.querySelector('.realscene-product-img'); const cs=getComputedStyle(i); const w=i.parentElement; const wcs=getComputedStyle(w);
          return {src:(i.currentSrc||i.src).split('/').pop(), natural:[i.naturalWidth,i.naturalHeight], styleW: i.style.width, styleH: i.style.height, transform: cs.transform, rect: i.getBoundingClientRect().toJSON(), willChange: cs.willChange, wrapper:{cls:w.className.slice(0,80), transform: wcs.transform, willChange: wcs.willChange}, dpr: devicePixelRatio} }""")
        print(json.dumps(info, ensure_ascii=False, indent=1))
        await b.close()
asyncio.run(main())
