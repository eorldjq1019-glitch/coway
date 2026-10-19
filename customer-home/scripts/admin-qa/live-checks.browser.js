// live-checks.browser.js
// 관리자 실주행 기계 검사 6대 항목 (브라우저 안 실행)
(function () {
  const INTERNAL_CODES = [
    "new", "qualified", "consulting", "quote_sent", "installation_review",
    "won", "lost", "on_hold", "submitted-to-hq", "hq-review",
    "contract-sent", "install-scheduled", "installed",
    "pending", "rejected", "agent", "manager", "branch_manager",
    "president", "super_admin",
    "promo", "partner_application", "home_form", "home_tour"
  ];

  function runLiveChecks(options = {}) {
    const violations = [];
    const bodyText = (document.body ? document.body.innerText : "") || "";

    // 1. 본문에 enc:v1: 노출
    if (bodyText.includes("enc:v1:")) {
      violations.push({
        kind: "encryption_exposed",
        detail: "암호화 데이터 표식(enc:v1:) 노출",
      });
    }

    // 2. 내부 코드 노출 (입력창·코드블록·data-allow-code 제외)
    const codeRegexes = INTERNAL_CODES.map((code) => ({
      code,
      regex: new RegExp(`(^|[^a-zA-Z0-9_-])${code}([^a-zA-Z0-9_-]|$)`, "i"),
    }));

    const allElements = document.querySelectorAll("body *");
    const checkedElements = new Set();

    for (const el of allElements) {
      if (el.closest("input, textarea, select, pre, code, [data-allow-code]")) continue;
      const cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;

      const directText = [...el.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent.trim())
        .filter(Boolean)
        .join(" ");

      if (!directText) continue;

      for (const { code, regex } of codeRegexes) {
        if (regex.test(directText)) {
          const key = `${code}:${directText.slice(0, 30)}`;
          if (!checkedElements.has(key)) {
            checkedElements.add(key);
            violations.push({
              kind: "internal_code_exposed",
              detail: `내부 코드 '${code}' 단독 노출 ('${directText.slice(0, 40)}')`,
            });
          }
        }
      }
    }

    // 3. 로딩 문구 잔류
    if (bodyText.includes("화면을 준비하고 있습니다")) {
      violations.push({
        kind: "loading_stuck",
        detail: "로딩 화면 미해제 (화면을 준비하고 있습니다 문구 잔류)",
      });
    }

    // 4. 글자 쪼개짐
    for (const el of allElements) {
      if (el.closest("input, textarea, select, pre, code, [data-allow-code]")) continue;
      const cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;
      const text = [...el.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent.trim())
        .join(" ")
        .trim();
      if (text.length < 4) continue;

      const rects = el.getClientRects();
      const lineTops = new Set();
      for (let i = 0; i < rects.length; i++) {
        lineTops.add(Math.round(rects[i].top));
      }
      const lineCount = lineTops.size;
      if (lineCount >= 3 && text.length / lineCount <= 3.0) {
        violations.push({
          kind: "text_broken",
          detail: `글자 쪼개짐 ('${text.slice(0, 30)}', ${text.length}자 ${lineCount}줄, 평균 ${(text.length / lineCount).toFixed(1)}자/줄)`,
        });
      }
    }

    // 5. 열린 창의 배경색 알파 < 1
    const dialogs = document.querySelectorAll('[role="dialog"], [role="alertdialog"], dialog[open]');
    for (const dlg of dialogs) {
      const cs = window.getComputedStyle(dlg);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;
      const r = dlg.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
      const alpha = m ? (m[1].split(",").length > 3 ? parseFloat(m[1].split(",")[3]) : 1) : 0;
      if (alpha < 0.999) {
        violations.push({
          kind: "dialog_transparent",
          detail: `열린 창 배경색 알파 < 1 (alpha=${alpha}, bg=${cs.backgroundColor})`,
        });
      }
    }

    // 6. 색 대비 검사 (contrast-audit.browser.js 로직)
    const parseRgba = (s) => {
      const m = s && s.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const a = m[1].split(",").map(Number);
      return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 };
    };
    const lum = (c) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const blend = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1,
    });
    const effBg = (el) => {
      let e = el, acc = null;
      while (e && e !== document.documentElement) {
        const c = parseRgba(window.getComputedStyle(e).backgroundColor);
        if (c && c.a > 0) {
          acc = acc ? blend(acc, c) : c;
          if (acc.a >= 0.999) return acc;
        }
        e = e.parentElement;
      }
      const body = parseRgba(window.getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
      return acc ? blend(acc, body) : body;
    };

    const seenContrast = new Set();
    for (const el of allElements) {
      const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
      if (!txt) continue;
      const cs = window.getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const fg = parseRgba(cs.color);
      if (!fg) continue;
      const bg = effBg(el);
      const f = fg.a < 1 ? blend(fg, bg) : fg;
      const l1 = lum(f), l2 = lum(bg);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      const size = parseFloat(cs.fontSize);
      const large = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) {
        const key = `${txt.slice(0, 15)}|${cs.color}`;
        if (!seenContrast.has(key)) {
          seenContrast.add(key);
          violations.push({
            kind: "contrast_low",
            detail: `대비 미달 (${ratio.toFixed(2)}:1 < ${large ? 3 : 4.5}:1) - '${txt.slice(0, 25)}' fg:${cs.color}`,
          });
        }
      }
    }

    return violations;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { runLiveChecks, INTERNAL_CODES };
  }

  return runLiveChecks;
})();
