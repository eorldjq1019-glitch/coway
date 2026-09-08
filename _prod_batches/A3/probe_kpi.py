"""클로드 검수: 관리자 대시보드 KPI 카드의 실제 색·잘림을 측정한다(라이트 테마 375/1440)."""
import asyncio, json, os, re, subprocess, sys, time, urllib.request
from playwright.async_api import async_playwright

BATCH = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(BATCH, "..", ".."))
CUSTOMER = os.path.join(ROOT, "customer-home")
PORT = 4188


def wait(url, timeout=40):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False


AUTH = """
window.__COWAY_TEST_AUTH__ = true;
"""


async def main():
    srv = subprocess.Popen(f"npx.cmd vite preview --port {PORT} --strictPort", cwd=CUSTOMER, shell=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        url = f"http://127.0.0.1:{PORT}/"
        if not wait(url):
            print("preview 기동 실패"); return
        async with async_playwright() as p:
            b = await p.chromium.launch(channel="chrome")
            out = {}
            for label, w, h in (("m375", 375, 812), ("d1440", 1440, 900)):
                ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
                pg = await ctx.new_page()
                await pg.add_init_script(AUTH)
                await pg.goto(url + "admin", wait_until="networkidle")
                await pg.wait_for_timeout(2500)
                out[label] = await pg.evaluate("""() => {
                  const res = {cards: [], overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, clipped: []};
                  const cards = [...document.querySelectorAll('.admin-stat-card, [class*=stat-card]')].slice(0, 4);
                  for (const c of cards) {
                    const cs = getComputedStyle(c);
                    const kids = [...c.querySelectorAll('span,small,strong,div')].slice(0, 4).map(k => ({
                      tag: k.tagName, text: (k.textContent||'').trim().slice(0, 14),
                      color: getComputedStyle(k).color, opacity: getComputedStyle(k).opacity,
                    }));
                    res.cards.push({bg: cs.backgroundColor, color: cs.color, kids});
                  }
                  for (const el of document.querySelectorAll('*')) {
                    if (el.children.length === 0 && el.textContent && el.textContent.trim() &&
                        el.scrollWidth > el.clientWidth + 2) {
                      res.clipped.push({t: el.textContent.trim().slice(0, 20), w: Math.round(el.clientWidth), sw: Math.round(el.scrollWidth)});
                      if (res.clipped.length >= 8) break;
                    }
                  }
                  return res;
                }""")
                await ctx.close()
            print(json.dumps(out, ensure_ascii=False, indent=1))
            await b.close()
    finally:
        subprocess.call(f"taskkill /F /T /PID {srv.pid}", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

asyncio.run(main())
