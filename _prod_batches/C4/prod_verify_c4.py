import asyncio, json, os, re
from playwright.async_api import async_playwright
OUT = os.path.join(os.path.dirname(__file__), "prod_after"); os.makedirs(OUT, exist_ok=True)
C = "https://eorldjq1019-glitch-coway-4dsk.vercel.app/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome"); res = {}
        for name, vp, mobile in (("m683", {"width": 683, "height": 1217}, True), ("d1920", {"width": 1920, "height": 1080}, False)):
            ctx = await b.new_context(viewport=vp, is_mobile=mobile, has_touch=mobile); pg = await ctx.new_page(); errs = []
            pg.on("console", lambda m: errs.append(m.text[:120]) if m.type == "error" else None)
            await pg.goto(C, wait_until="networkidle"); await pg.wait_for_timeout(1500)
            chips = pg.locator(".housing-chip, [class*=housing] button")
            for i in range(await chips.count()):
                if "다가구" in (await chips.nth(i).inner_text()): await chips.nth(i).click(); break
            await pg.wait_for_timeout(2000)
            await pg.locator(".view-toggle-btn").first.click(); await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f"{OUT}/{name}-realscene.png")
            info = await pg.evaluate("""() => { const bg=document.querySelector('.realscene-room-bg'); const img=document.querySelector('.realscene-product-img'); const hints=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && /좌우: 가전 이동/.test(e.textContent||'')).length; return {bg: bg? {src: bg.getAttribute('src'), nat: bg.naturalWidth, filter: getComputedStyle(bg).filter}:null, product: img? {src: (img.src||'').split('/').slice(-2).join('/'), h: Math.round(img.getBoundingClientRect().height)}:null, hints} }""")
            lineup = pg.locator(".capsule-models-btn, .capsule-info-toggle-btn")
            if await lineup.count(): await lineup.first.click(); await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f"{OUT}/{name}-lineup.png")
            info["lineup"] = await pg.evaluate("""() => { const d=document.querySelector('[role=dialog]'); if(!d) return null; const r=d.getBoundingClientRect(); const h=d.querySelector('h3,h2'); return {title: h? h.textContent.trim(): null, top: Math.round(r.top), inViewport: r.top < innerHeight, items: d.querySelectorAll('img').length} }""")
            info["console_errors"] = errs[:5]; res[name] = info; await ctx.close()
        await b.close(); print(json.dumps(res, ensure_ascii=False, indent=1))
asyncio.run(main())
