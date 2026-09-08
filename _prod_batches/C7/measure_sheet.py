import asyncio, os, json
from playwright.async_api import async_playwright
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "measure"); os.makedirs(OUT, exist_ok=True)
URL = "https://eorldjq1019-glitch-coway-4dsk.vercel.app/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome"); res = {}
        for name, vw, vh, mobile in (("d711", 711, 897, False), ("m375", 375, 812, True)):
            ctx = await b.new_context(viewport={"width": vw, "height": vh}, is_mobile=mobile, has_touch=mobile, device_scale_factor=1)
            pg = await ctx.new_page()
            await pg.goto(URL, wait_until="networkidle"); await pg.wait_for_timeout(1500)
            chips = pg.locator(".housing-chip, [class*=housing] button")
            for i in range(await chips.count()):
                if "원룸" in (await chips.nth(i).inner_text()): await chips.nth(i).click(); break
            await pg.wait_for_timeout(3000)
            tg = pg.locator(".view-toggle-btn, .top-viewmode-toggle-btn, button:has-text('실사'), button:has-text('뷰')")
            if await tg.count() == 0:
                res[name + "-buttons"] = [t[:20] for t in await pg.locator("button").all_inner_texts()][:40]
                await pg.screenshot(path=f"{OUT}/{name}-home.png"); await ctx.close(); continue
            res[name + "-toggles"] = [await tg.nth(i).inner_text() for i in range(min(await tg.count(), 6))]
            await tg.first.click(timeout=15000); await pg.wait_for_timeout(1500)
            bar = pg.locator(".showroom-bottom-dock-nav button, [class*=dock] button")
            for i in range(await bar.count()):
                if os.environ.get("CAT", "공기청정기") in (await bar.nth(i).inner_text()): await bar.nth(i).click(); break
            await pg.wait_for_timeout(2500)
            r = await pg.evaluate("() => { const i=document.querySelector('.realscene-product-img'); const s=i&&i.closest('[class*=stage], [class*=scene]'); return i? {img: i.getBoundingClientRect().toJSON(), stage: s? s.getBoundingClientRect().toJSON(): null, cls: s? s.className: null} : null }")
            await pg.screenshot(path=f"{OUT}/{name}-scene.png")
            await pg.locator(".capsule-models-btn").first.click(); await pg.wait_for_timeout(1200)
            await pg.screenshot(path=f"{OUT}/{name}-sheet.png")
            info = await pg.evaluate("""() => { const c=document.querySelector('.mobile-model-sheet-container'); if(!c) return null; const kids=Array.from(c.children).slice(0,8).map(k=>({cls:k.className.slice(0,60), r:k.getBoundingClientRect().toJSON(), oh: k.scrollHeight}));
              const list=c.querySelector('.sheet-models-list'); const first=list&&list.firstElementChild; return {container:c.getBoundingClientRect().toJSON(), cstyle:{maxH:getComputedStyle(c).maxHeight, ov:getComputedStyle(c).overflowY}, kids, list: list? {r:list.getBoundingClientRect().toJSON(), style:{maxH:getComputedStyle(list).maxHeight, dir:getComputedStyle(list).flexDirection, ov:getComputedStyle(list).overflowY, ovx:getComputedStyle(list).overflowX}, n:list.children.length, first: first? {r: first.getBoundingClientRect().toJSON(), cls: first.className}:null}:null } }""")
            res[name] = {"product": r, "sheet": info}
            await ctx.close()
        await b.close(); print(json.dumps(res, ensure_ascii=False, indent=1))
asyncio.run(main())
