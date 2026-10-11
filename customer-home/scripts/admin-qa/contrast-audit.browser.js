// 출처: A:/안티그래비티/_tools/ops/contrast-audit.browser.js
// 브라우저 안에서 실행하는 텍스트 색 대비 스윕 (WCAG 2.x 상대휘도).
// 사용: page.evaluate(`(${AUDIT_SRC})("태그")`) — 반환 { tag, mode, n, out:[{t,cls,fg,bg,ratio}] }
// 규칙: 본문 4.5:1, 큰 글씨(24px 이상 또는 18.66px+bold) 3:1 미만이면 위반.
// 배경은 조상으로 올라가며 반투명을 합성(이미지 배경은 고려하지 않음 — 그런 요소는 반드시 불투명 pill 을 깔 것).
(function (tag) {
  const p = (s) => { const m = s && s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(",").map(Number); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const effBg = (el) => {
    let e = el, acc = null;
    while (e && e !== document.documentElement) {
      const c = p(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0) { acc = acc ? blend(acc, c) : c; if (acc.a >= 0.999) return acc; }
      e = e.parentElement;
    }
    const body = p(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
    return acc ? blend(acc, body) : body;
  };
  const out = []; const seen = new Set();
  for (const el of document.querySelectorAll("body *")) {
    const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
    if (!txt) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
    const fg = p(cs.color); if (!fg) continue;
    const bg = effBg(el); const f = fg.a < 1 ? blend(fg, bg) : fg;
    const l1 = lum(f), l2 = lum(bg); const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const size = parseFloat(cs.fontSize); const large = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) {
      const cls = typeof el.className === "string" ? el.className : "";
      const key = cls + "|" + txt.slice(0, 12); if (seen.has(key)) continue; seen.add(key);
      out.push({ t: txt.slice(0, 30), cls: cls.slice(0, 60), fg: cs.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`, ratio: +ratio.toFixed(2) });
    }
  }
  return { tag, mode: document.documentElement.classList.contains("dark") ? "dark" : "light", n: out.length, out: out.sort((a, b) => a.ratio - b.ratio) };
})
