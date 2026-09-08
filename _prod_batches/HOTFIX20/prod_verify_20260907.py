import asyncio, json, os
from playwright.async_api import async_playwright
OUT = os.path.join(os.path.dirname(__file__), "prod_after"); os.makedirs(OUT, exist_ok=True)
C = "https://eorldjq1019-glitch-coway-4dsk.vercel.app/"; P = "https://eorldjq1019-glitch-coway-124d.vercel.app/"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome"); res = {}
        # customer showroom 683
        ctx = await b.new_context(viewport={"width": 683, "height": 1217}, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs = []
        pg.on("console", lambda m: errs.append(m.text[:120]) if m.type == "error" else None)
        await pg.goto(C, wait_until="networkidle"); await pg.wait_for_timeout(1500)
        chips = pg.locator(".housing-chip, [class*=housing] button"); n = await chips.count()
        for i in range(n):
            t = await chips.nth(i).inner_text()
            if "다가구" in t or "아파트" in t: await chips.nth(i).click(); break
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f"{OUT}/c683-floorplan.png")
        res["customer"] = await pg.evaluate("""() => { const img=document.querySelector('.floorplan-img, [class*=floorplan] img'); const ir=img? img.getBoundingClientRect():null; const pins=[...document.querySelectorAll('.scene-placed-product-badge, [class*=placed-product-badge]')].map(e=>{const r=e.getBoundingClientRect(); return {t:e.textContent, inside: ir? (r.left>=ir.left-1&&r.right<=ir.right+1&&r.top>=ir.top-1&&r.bottom<=ir.bottom+1):null}}); return {cutouts: document.querySelectorAll('.scene-placed-product-img').length, pins, bar:[...document.querySelectorAll('.dock-item-badge')].map(e=>e.textContent).join(','), summary: (document.querySelector('.pin-summary-card')||{}).textContent?.slice(0,60)} }""")
        res["customer_console_errors"] = errs[:5]
        await ctx.close()
        # partners 375
        ctx2 = await b.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, device_scale_factor=2)
        pg2 = await ctx2.new_page(); errs2 = []
        pg2.on("console", lambda m: errs2.append(m.text[:120]) if m.type == "error" else None)
        await pg2.goto(P, wait_until="networkidle"); await pg2.wait_for_timeout(1500)
        await pg2.screenshot(path=f"{OUT}/p375-top.png")
        res["partners"] = await pg2.evaluate("""() => ({logo: !!document.querySelector('header img[src*="coway-logo-circle"]'), logoLoaded: (document.querySelector('header img[src*="coway-logo-circle"]')||{}).naturalWidth>0, skipVisible: (()=>{const a=document.querySelector('.skip-link'); if(!a) return null; const r=a.getBoundingClientRect(); return r.width>1&&r.left>=0;})(), broken: [...document.images].filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.src.split('/').pop()).slice(0,5)})""")
        await pg2.goto(P + "apply", wait_until="networkidle"); await pg2.wait_for_timeout(1000)
        res["partners_apply_consent"] = await pg2.evaluate("() => ({allConsent: !!document.querySelector('input[type=checkbox]'), accordion: document.querySelectorAll('button[aria-expanded]').length, text: (document.body.innerText.match(/전체 동의|야간/g)||[]).length})")
        await pg2.screenshot(path=f"{OUT}/p375-apply.png", full_page=False)
        res["partners_console_errors"] = errs2[:5]
        await b.close(); print(json.dumps(res, ensure_ascii=False, indent=1))
asyncio.run(main())
