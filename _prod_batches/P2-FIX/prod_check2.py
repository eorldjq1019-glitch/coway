import asyncio, os, json, re, urllib.request
from playwright.async_api import async_playwright
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "prod_after"); os.makedirs(OUT, exist_ok=True)
PARTNERS = "https://eorldjq1019-glitch-coway-124d.vercel.app/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome"); res = {}
        for name, vw, vh, mobile in (("p375", 375, 812, True), ("p1280", 1280, 800, False)):
            ctx = await b.new_context(viewport={"width": vw, "height": vh}, is_mobile=mobile, has_touch=mobile, device_scale_factor=1)
            pg = await ctx.new_page(); errs = []; scripts = set()
            pg.on("console", lambda m: errs.append(m.text[:120]) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)[:120]))
            pg.on("response", lambda r: scripts.add(r.url) if r.url.endswith(".js") else None)
            await pg.goto(PARTNERS, wait_until="networkidle"); await pg.wait_for_timeout(2000)
            # 히어로 트랙 높이: 슬롯 카드의 가장 가까운 sticky 조상의 부모(트랙)
            track_h = await pg.evaluate("""() => { let e=document.querySelector('[data-testid=hero-slot-card]'); if(!e) return null; let n=e; while(n && getComputedStyle(n).position!=='sticky') n=n.parentElement; const t=n?n.parentElement:null; return t? t.getBoundingClientRect().height : null; }""")
            tops = []
            if track_h:
                for k in range(0, 21):
                    y = (track_h - vh) * k / 20
                    await pg.evaluate("y => window.scrollTo(0, y)", y); await pg.wait_for_timeout(350)
                    info = await pg.evaluate("() => { const e=document.querySelector('[data-testid=hero-slot-card]'); const r=e.getBoundingClientRect(); return {top: Math.round(r.top), op: +getComputedStyle(e).opacity, z: getComputedStyle(e).zIndex}; }")
                    tops.append([round(k/20, 2), info["top"], info["op"], info["z"]])
                    if k in (9, 10, 11, 12, 14, 20):
                        await pg.screenshot(path=f"{OUT}/{name}-k{k}.png")
            marker = None
            for u in scripts:
                try:
                    body = urllib.request.urlopen(u, timeout=15).read().decode("utf-8", "ignore")
                except Exception:
                    continue
                if "hero-slot-card" in body:
                    marker = {"chunk": u.split("/")[-1], "p2fix_zindex": bool(re.search(r"<\.62\?18:32", body)), "old_tStart": ("tStart" in body)}
            res[name] = {"track_h": track_h, "console": errs[:5], "path": tops, "marker": marker}
            await ctx.close()
        await b.close(); print(json.dumps(res, ensure_ascii=False))
asyncio.run(main())
