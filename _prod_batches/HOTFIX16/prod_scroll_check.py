import asyncio, json, os, sys
from playwright.async_api import async_playwright

URL = "https://eorldjq1019-glitch-coway-124d.vercel.app/"
OUT = os.path.join(os.path.dirname(__file__), "prod_check")
os.makedirs(OUT, exist_ok=True)

SAMPLE = """() => {
  const q = s => document.querySelector(s);
  const cs = el => el ? getComputedStyle(el) : null;
  const hl = cs(q('[data-testid=hero-scroll-headline]'));
  const bd = cs(q('[data-testid=hero-scroll-board]'));
  const wl = cs(q('[data-testid=hero-scroll-wallet]'));
  const c0 = q('[data-testid=hero-scroll-card-0]');
  const amt = [...document.querySelectorAll('span')].map(s => s.textContent).find(t => /^[0-9,]+$/.test(t || ''));
  return { scrollY: window.scrollY, headline: hl && hl.opacity, board: bd && bd.opacity, wallet: wl && wl.opacity,
           card0: c0 && cs(c0).opacity, card0Rect: c0 && [Math.round(c0.getBoundingClientRect().left), Math.round(c0.getBoundingClientRect().top)], amount: amt };
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        results = {}
        for name, vp, mobile in (("m375", {"width": 375, "height": 812}, True), ("d1280", {"width": 1280, "height": 800}, False)):
            ctx = await b.new_context(viewport=vp, is_mobile=mobile, device_scale_factor=2 if mobile else 1)
            pg = await ctx.new_page()
            await pg.goto(URL, wait_until="networkidle")
            await pg.wait_for_timeout(1500)
            rows = []
            for i in range(9):
                await pg.screenshot(path=os.path.join(OUT, f"{name}-{i:02d}.png"))
                rows.append(await pg.evaluate(SAMPLE))
                await pg.mouse.wheel(0, 250)
                await pg.wait_for_timeout(400)
            results[name] = rows
            await ctx.close()
        await b.close()
        print(json.dumps(results, ensure_ascii=False, indent=1))

asyncio.run(main())
