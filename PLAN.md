---
intent: 카카오톡 UA에서 hero-scroll 레이아웃 문제 재현 스크립트 생성 및 실행
risk: low
owns:
  - _prod_batches/P4/**
verify: python repro_kakao.py
attempt: 1
open: none
---

## 작업 순서

1. `_prod_batches/P4` 폴더 생성 (이미 생성됨)
2. `_prod_batches/P4/repro_kakao.py` 파일 생성:
   - UTF-8 인코딩
   - 아래 Python 스크립트 정확히 저장

```python
import asyncio, json
from playwright.async_api import async_playwright
URL = "https://eorldjq1019-glitch-coway-124d.vercel.app/"
KAKAO_UA = "Mozilla/5.0 (Linux; Android 10; SM-G975N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36 KAKAOTALK 10.4.3"
async def probe(b, ua, label):
    kw = dict(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True, device_scale_factor=2)
    if ua: kw["user_agent"] = ua
    ctx = await b.new_context(**kw)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
    pg.on("console", lambda m: errs.append("console:" + m.text[:120]) if m.type == "error" else None)
    await pg.goto(URL, wait_until="networkidle"); await pg.wait_for_timeout(1800)
    info = {"dvh": await pg.evaluate("() => CSS.supports('height','100dvh')"),
            "reduced": await pg.evaluate("() => matchMedia('(prefers-reduced-motion: reduce)').matches"),
            "static_fallback": await pg.locator("[data-testid=hero-scroll-static]").count(),
            "track": await pg.locator("[data-testid=hero-scroll-track]").count()}
    info["sizes"] = await pg.evaluate("""() => { const t=document.querySelector('[data-testid=hero-scroll-track]'); if(!t) return null; const s=t.firstElementChild; return {trackH: Math.round(t.getBoundingClientRect().height), stickyH: Math.round(s.getBoundingClientRect().height), pos: getComputedStyle(s).position}; }""")
    tops = []
    for frac in (0.0, 0.3, 0.5, 0.7, 1.0):
        await pg.evaluate("f => { const t=document.querySelector('[data-testid=hero-scroll-track]'); const h=t? t.getBoundingClientRect().height : document.body.scrollHeight; window.scrollTo(0, (h-innerHeight)*f); }", frac)
        await pg.wait_for_timeout(500)
        tops.append([frac,
                     await pg.evaluate("() => { const e=document.querySelector('[data-testid=hero-slot-card]'); return e? Math.round(e.getBoundingClientRect().top) : null }"),
                     await pg.evaluate("() => { const e=document.querySelector('[data-testid=hero-slot-card]'); return e? +getComputedStyle(e).opacity : null }")])
    info["card_path"] = tops; info["errors"] = errs[:4]
    await ctx.close(); return {label: info}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome"); out = {}
        out.update(await probe(b, None, "normal"))
        out.update(await probe(b, KAKAO_UA, "kakao_ua"))
        await b.close(); print(json.dumps(out, ensure_ascii=False, indent=1))
asyncio.run(main())
```

3. 생성 후 스크립트 실행하지 말 것 — 클로드가 직접 실행할 것
