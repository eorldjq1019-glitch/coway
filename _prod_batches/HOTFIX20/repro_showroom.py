import asyncio, json, os, re
from playwright.async_api import async_playwright

URL = "https://eorldjq1019-glitch-coway-4dsk.vercel.app/"
OUT = os.path.join(os.path.dirname(__file__), "shots"); os.makedirs(OUT, exist_ok=True)

MEASURE = """() => {
  const big = [...document.querySelectorAll('body *')].map(e => ({el: e, r: e.getBoundingClientRect()})).filter(x => x.r.height > 600)
    .map(x => ({tag: x.el.tagName, cls: (x.el.className||'').toString().slice(0,60), h: Math.round(x.r.height), top: Math.round(x.r.top), minH: getComputedStyle(x.el).minHeight, ov: getComputedStyle(x.el).overflowY}));
  const main = document.querySelector('.hybrid-1an-main-stage');
  const stage = document.querySelector('[class*=floorplan-stage], [class*=scene-stage]');
  return {scrollY: window.scrollY, docH: document.documentElement.scrollHeight, innerH: innerHeight, bodyOv: getComputedStyle(document.body).overflowY, htmlOv: getComputedStyle(document.documentElement).overflowY,
    main: main && {h: Math.round(main.getBoundingClientRect().height), minH: getComputedStyle(main).minHeight, cls: main.className},
    stage: stage && {h: Math.round(stage.getBoundingClientRect().height), cls: stage.className.slice(0,80)}, big,
    placed: [...document.querySelectorAll('.scene-placed-product-img')].map(i => ({alt: i.alt, h: Math.round(i.getBoundingClientRect().height), w: Math.round(i.getBoundingClientRect().width), src: i.src.split('/').slice(-2).join('/')}))};
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        ctx = await b.new_context(viewport={"width": 683, "height": 1217}, is_mobile=True, has_touch=True, device_scale_factor=1)
        pg = await ctx.new_page()
        errors = []
        pg.on("console", lambda m: errors.append(f"{m.type}: {m.text[:200]}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: errors.append(f"pageerror: {str(e)[:200]}"))
        await pg.goto(URL, wait_until="networkidle"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f"{OUT}/00-home.png")
        # housing selection: pick the 3rd chip (family/apt)
        chips = pg.locator(".housing-chip, [class*=housing] button")
        n = await chips.count(); print("housing buttons:", n)
        texts = [await chips.nth(i).inner_text() for i in range(min(n, 8))]; print(texts)
        target = None
        for i in range(n):
            t = (await chips.nth(i).inner_text()) or ""
            if "다가구" in t or "아파트" in t or "84" in t: target = i; break
        if target is None and n: target = n - 1
        if target is not None:
            await chips.nth(target).click(); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f"{OUT}/01-after-select.png", full_page=False)
        print(json.dumps(await pg.evaluate(MEASURE), ensure_ascii=False, indent=1))
        await pg.screenshot(path=f"{OUT}/02-fullpage.png", full_page=True)
        # try to add to cart: tap first bottom-bar product then look for add button
        bar = pg.locator("[class*=bottom-bar] button, [class*=dock] button, nav button")
        print("bottom bar buttons:", await bar.count())
        for i in range(await bar.count()):
            t = await bar.nth(i).inner_text()
            if "인덕션" in t or "정수기" in t:
                await bar.nth(i).click(); await pg.wait_for_timeout(1200); break
        await pg.screenshot(path=f"{OUT}/03-after-product-tap.png")
        add = pg.locator("button").filter(has_text=re.compile("담기|장바구니에|추가|선택"))
        print("add buttons:", await add.count())
        if await add.count():
            await add.first.click(); await pg.wait_for_timeout(1000)
            await pg.screenshot(path=f"{OUT}/04-after-add.png")
        # cart count
        cart_txt = await pg.evaluate("() => { const el=[...document.querySelectorAll('button,div')].find(e=>/장바구니/.test(e.textContent||'') && e.getBoundingClientRect().height<120); return el? el.innerText : null }")
        print("cart:", cart_txt)
        print("console:", json.dumps(errors[:15], ensure_ascii=False, indent=1))
        # touch swipe up on main stage and on bottom bar -> does footer come?
        for name,(x,y) in {"stage":(340,500),"bottombar":(340,1150)}.items():
            await pg.mouse.move(x,y); await pg.touchscreen.tap(x,y) if False else None
            await pg.evaluate("""([x,y])=>{const el=document.elementFromPoint(x,y);const t=(type,cy)=>el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[new Touch({identifier:1,target:el,clientX:x,clientY:cy})],changedTouches:[new Touch({identifier:1,target:el,clientX:x,clientY:cy})]}));t('touchstart',y);t('touchmove',y-150);t('touchend',y-300);}""",[x,y])
            await pg.wait_for_timeout(900)
            st = await pg.evaluate("() => { const c=document.querySelector('.showroom-snap-container'); return {snapScrollTop: c? c.scrollTop : null, winY: window.scrollY, sheetOpen: !!document.querySelector('[class*=sheet-open], .mobile-cart-sheet, [class*=product-model-sheet]') } }")
            print("swipe-up", name, st)
        await pg.screenshot(path=f"{OUT}/05-after-swipes.png")
        await b.close()

asyncio.run(main())
