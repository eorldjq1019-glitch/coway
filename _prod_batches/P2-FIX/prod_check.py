import asyncio, os, json, sys
from playwright.async_api import async_playwright
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "prod_after"); os.makedirs(OUT, exist_ok=True)
PARTNERS = "https://eorldjq1019-glitch-coway-124d.vercel.app/"
CUSTOMER = "https://eorldjq1019-glitch-coway-4dsk.vercel.app/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome"); res = {}
        for name, url, vw, vh, mobile in (("partners-375", PARTNERS, 375, 812, True), ("partners-1280", PARTNERS, 1280, 800, False), ("customer-375", CUSTOMER, 375, 812, True)):
            ctx = await b.new_context(viewport={"width": vw, "height": vh}, is_mobile=mobile, has_touch=mobile, device_scale_factor=2)
            pg = await ctx.new_page(); errs = []
            pg.on("console", lambda m: errs.append(m.text[:120]) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)[:120]))
            await pg.goto(url, wait_until="networkidle"); await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f"{OUT}/{name}-p0.png")
            info = {"boundary": await pg.locator("text=문제가 발생했습니다").count(), "console": errs[:5]}
            if name.startswith("partners"):
                # 시퀀스 진행: 스크롤 트랙 높이 기준 50%·70%·100% 지점 스크롤 후 슬롯 카드 rect
                for frac in (0.5, 0.7, 1.0):
                    await pg.evaluate("f => { const t=document.querySelector('[data-hero-track]')||document.body; const h=t.scrollHeight||document.body.scrollHeight; window.scrollTo(0, Math.round(h*0.6*f)); }", frac)
                    await pg.wait_for_timeout(900)
                    await pg.screenshot(path=f"{OUT}/{name}-s{frac}.png")
                info["slotcard"] = await pg.evaluate("() => { const e=document.querySelector('[data-testid=hero-slot-card]'); if(!e) return null; const r=e.getBoundingClientRect(); return {top: Math.round(r.top), w: Math.round(r.width), z: getComputedStyle(e).zIndex, op: getComputedStyle(e).opacity}; }")
                info["assets"] = await pg.evaluate("() => Array.from(document.images).filter(i=>i.src.includes('/brand/')).map(i=>({f:i.src.split('/').pop(), ok:i.complete&&i.naturalWidth>0}))")
            res[name] = info
            await ctx.close()
        await b.close(); print(json.dumps(res, ensure_ascii=False, indent=1))
asyncio.run(main())
