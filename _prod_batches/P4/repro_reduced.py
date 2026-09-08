"""클로드 진단: 모바일에서 히어로 시퀀스가 멈추는 것이 prefers-reduced-motion(절전/애니메이션 끄기)
때문인지 확인. reduce 상태에서 정적 대체 레이아웃이 나오면 사장님 화면과 일치한다."""
import asyncio, json, os
from playwright.async_api import async_playwright

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "reduced")
os.makedirs(OUT, exist_ok=True)
URL = "https://eorldjq1019-glitch-coway-124d.vercel.app/"


async def probe(b, reduced, label):
    ctx = await b.new_context(viewport={"width": 375, "height": 812}, is_mobile=True,
                              has_touch=True, device_scale_factor=3,
                              reduced_motion="reduce" if reduced else "no-preference")
    pg = await ctx.new_page()
    await pg.goto(URL, wait_until="networkidle"); await pg.wait_for_timeout(2500)
    info = {
        "reduced_match": await pg.evaluate("() => matchMedia('(prefers-reduced-motion: reduce)').matches"),
        "static_fallback": await pg.locator("[data-testid=hero-scroll-static]").count(),
        "track": await pg.locator("[data-testid=hero-scroll-track]").count(),
        "wallet_top": await pg.evaluate(
            "() => { const e=[...document.querySelectorAll('*')].find(x=>x.children.length===0 &&"
            " x.textContent && x.textContent.trim()==='예시: 이렇게 추천하면');"
            " return e? Math.round(e.getBoundingClientRect().top) : null }"),
        "doc_height": await pg.evaluate("() => document.body.scrollHeight"),
    }
    await pg.screenshot(path=f"{OUT}/{label}.png")
    await pg.evaluate("() => window.scrollTo(0, 700)"); await pg.wait_for_timeout(600)
    await pg.screenshot(path=f"{OUT}/{label}-scroll700.png")
    await ctx.close()
    return {label: info}


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome"); out = {}
        out.update(await probe(b, False, "normal"))
        out.update(await probe(b, True, "reduced"))
        await b.close()
        print(json.dumps(out, ensure_ascii=False, indent=1))

asyncio.run(main())
