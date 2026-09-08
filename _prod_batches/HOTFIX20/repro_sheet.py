import asyncio, json, os, re
from playwright.async_api import async_playwright
OUT = os.path.join(os.path.dirname(__file__), "prod_after"); os.makedirs(OUT, exist_ok=True)
C = "https://eorldjq1019-glitch-coway-4dsk.vercel.app/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        ctx = await b.new_context(viewport={"width": 1005, "height": 1880}, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        await pg.goto(C, wait_until="networkidle"); await pg.wait_for_timeout(1500)
        chips = pg.locator(".housing-chip, [class*=housing] button")
        for i in range(await chips.count()):
            if "다가구" in (await chips.nth(i).inner_text()): await chips.nth(i).click(); break
        await pg.wait_for_timeout(2000)
        await pg.locator(".view-toggle-btn").first.click(); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f"{OUT}/s1005-realscene.png")
        lineup = pg.locator(".capsule-models-btn, .capsule-info-toggle-btn")
        print("lineup btn:", await lineup.count())
        if await lineup.count(): await lineup.first.click(); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=f"{OUT}/s1005-sheet.png")
        info = await pg.evaluate("""() => { const body=document.body; const dlg=document.querySelector('[role=dialog]'); const r=dlg? dlg.getBoundingClientRect():null; const ov=[...document.querySelectorAll('[data-radix-dialog-overlay], [class*=overlay]')].map(e=>({cls:e.className.toString().slice(0,50), op:getComputedStyle(e).opacity, bg:getComputedStyle(e).backgroundColor})); return {scrollLocked: body.getAttribute('data-scroll-locked'), pe: body.style.pointerEvents, dialog: r? {top:Math.round(r.top),h:Math.round(r.height),w:Math.round(r.width),vis:getComputedStyle(dlg).visibility,op:getComputedStyle(dlg).opacity,tf:getComputedStyle(dlg).transform.slice(0,40),cls:dlg.className.toString().slice(0,80)}:null, overlays: ov.slice(0,3), innerW: innerWidth} }""")
        print(json.dumps(info, ensure_ascii=False))
        # cart sheet
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(500)
        cart = pg.locator("button").filter(has_text=re.compile("장바구니"))
        if await cart.count(): await cart.first.click(); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=f"{OUT}/s1005-cart.png")
        info2 = await pg.evaluate("""() => { const dlg=document.querySelector('[role=dialog]'); const r=dlg? dlg.getBoundingClientRect():null; return {scrollLocked: document.body.getAttribute('data-scroll-locked'), dialog: r? {top:Math.round(r.top),h:Math.round(r.height),w:Math.round(r.width),op:getComputedStyle(dlg).opacity,tf:getComputedStyle(dlg).transform.slice(0,40),cls:dlg.className.toString().slice(0,60)}:null} }""")
        print("cart:", json.dumps(info2, ensure_ascii=False))
        await b.close()
asyncio.run(main())
