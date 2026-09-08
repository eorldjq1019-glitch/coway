"""클로드 진단: 파트너스 /tools(활용 도구·교육자료), /apply(동의 아코디언) 모바일 375 상태 점검."""
import asyncio, json, os
from playwright.async_api import async_playwright

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots"); os.makedirs(OUT, exist_ok=True)
BASE = "https://eorldjq1019-glitch-coway-124d.vercel.app"


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome"); res = {}
        for path, label in (("/tools", "tools"), ("/apply", "apply")):
            ctx = await b.new_context(viewport={"width": 375, "height": 812}, is_mobile=True,
                                      has_touch=True, device_scale_factor=3)
            pg = await ctx.new_page(); errs = []
            pg.on("console", lambda m: errs.append(m.text[:150]) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)[:150]))
            pg.on("response", lambda r: errs.append(f"http{r.status} {r.url[-60:]}") if r.status >= 400 else None)
            await pg.goto(BASE + path, wait_until="networkidle"); await pg.wait_for_timeout(3000)
            await pg.screenshot(path=f"{OUT}/{label}-375.png", full_page=True)
            res[label] = {
                "errors": errs[:8],
                "boundary": await pg.locator("text=문제가 발생했습니다").count(),
                "empty_leaf": await pg.evaluate(
                    "() => [...document.querySelectorAll('a,button,h1,h2,h3,strong,span')]"
                    ".filter(e=>e.children.length===0 && (!e.textContent || !e.textContent.trim())).length"),
                "overflow_x": await pg.evaluate(
                    "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"),
                "truncated": await pg.evaluate(
                    "() => [...document.querySelectorAll('*')].filter(e=>e.children.length===0 &&"
                    " e.scrollWidth > e.clientWidth + 2 && e.textContent && e.textContent.trim())"
                    ".slice(0,12).map(e=>({t:e.textContent.trim().slice(0,30), cls:(e.className||'').toString().slice(0,60),"
                    " w:Math.round(e.clientWidth), sw:Math.round(e.scrollWidth)}))"),
            }
            await ctx.close()
        print(json.dumps(res, ensure_ascii=False, indent=1))
        await b.close()

asyncio.run(main())
