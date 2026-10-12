import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TAB_TARGETS, DIALOG_TARGETS } from "./uxTabTargets.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIT_PATH = path.resolve(__dirname, "contrast-audit.browser.js");

export const TIME_ONLY_REGEXES = [
  /^(오전|오후)\s?\d{1,2}:\d{2}$/,
  /^\d{1,2}:\d{2}$/,
];

export const ENGLISH_REGEX = /^[A-Za-z][A-Za-z ,.'!?-]{11,}$/;
export const ENGLISH_EXCLUDE_PREFIX = /^(Coway|COWAY|LIVE|SMS|LMS|API|ICS|CSV|PDF|URL|OTP|ID)/;

export const OVERLAP_INTERSECT_MIN = 3;

export function rectsOverlap(a, b, min = OVERLAP_INTERSECT_MIN) {
  if (!a || !b) return false;
  const left = Math.max(a.left, b.left);
  const right = Math.min(a.right, b.right);
  const top = Math.max(a.top, b.top);
  const bottom = Math.min(a.bottom, b.bottom);
  return (right - left > min) && (bottom - top > min);
}

export function visibleRect(rect, clipRects) {
  if (!rect) return null;
  let left = rect.left;
  let top = rect.top;
  let right = rect.right;
  let bottom = rect.bottom;

  if (Array.isArray(clipRects)) {
    for (const c of clipRects) {
      if (!c) continue;
      left = Math.max(left, c.left);
      top = Math.max(top, c.top);
      right = Math.min(right, c.right);
      bottom = Math.min(bottom, c.bottom);
      if (right <= left || bottom <= top) {
        return null;
      }
    }
  }

  if (right <= left || bottom <= top) {
    return null;
  }
  return { left, top, right, bottom };
}

export function isRealOverlap(a, b) {
  if (!a || !b || !a.vis || !b.vis) return false;
  const left = Math.max(a.vis.left, b.vis.left);
  const right = Math.min(a.vis.right, b.vis.right);
  const top = Math.max(a.vis.top, b.vis.top);
  const bottom = Math.min(a.vis.bottom, b.vis.bottom);

  if (right - left <= 3 || bottom - top <= 3) {
    return false;
  }

  if (a.hitSelfOrOther === false || b.hitSelfOrOther === false) {
    return false;
  }

  return true;
}

export function sameLayer(a, b) {
  const la = a?.layerId ?? null;
  const lb = b?.layerId ?? null;
  return la === lb;
}


export function isTimeOnly(text) {
  if (typeof text !== "string") return false;
  const s = text.trim();
  return TIME_ONLY_REGEXES.some((re) => re.test(s));
}

export function isSuspiciousEnglish(text) {
  if (typeof text !== "string") return false;
  const s = text.trim();
  if (!ENGLISH_REGEX.test(s)) return false;
  return !ENGLISH_EXCLUDE_PREFIX.test(s);
}

export function toMeasureRecord(contrastResult, extraResult, consoleErrors) {
  const c = contrastResult || { n: 0, out: [] };
  const x = extraResult || { clip: [], timeOnly: [], eng: [], overlap: [] };
  const errs = consoleErrors || [];
  return {
    contrast: c.n,
    low: (c.out || []).slice(0, 5),
    clip: x.clip || [],
    timeOnly: x.timeOnly || [],
    english: x.eng || [],
    overlap: x.overlap || [],
    consoleErrors: errs.slice(0, 4),
  };
}

export function summarizeUxSweep(results) {
  let total = 0;
  let contrast = 0;
  let clip = 0;
  let overlap = 0;
  let consoleErrors = 0;
  let timeOnly = 0;
  let english = 0;
  let navFail = 0;
  const items = [];
  const measuredKeys = [];

  for (const [key, v] of Object.entries(results || {})) {
    total++;
    measuredKeys.push(key);
    if (v.error) {
      navFail++;
      items.push({
        key,
        error: v.error,
        contrast: 0,
        low: [],
        clip: [],
        overlap: [],
        timeOnly: [],
        english: [],
        consoleErrors: [],
      });
      continue;
    }

    const c = Math.max(v.contrast || 0, 0);
    const low = v.low || [];
    const cl = v.clip || [];
    const ov = v.overlap || [];
    const to = v.timeOnly || [];
    const en = v.eng || v.english || [];
    const ce = v.consoleErrors || [];

    contrast += c;
    clip += cl.length;
    overlap += ov.length;
    consoleErrors += ce.length;
    timeOnly += to.length;
    english += en.length;

    const hasIssue = c > 0 || cl.length > 0 || ov.length > 0 || ce.length > 0 || to.length > 0 || en.length > 0;
    if (hasIssue) {
      items.push({
        key,
        contrast: c,
        low,
        clip: cl,
        overlap: ov,
        timeOnly: to,
        english: en,
        consoleErrors: ce,
      });
    }
  }

  return {
    total,
    contrast,
    clip,
    overlap,
    consoleErrors,
    timeOnly,
    english,
    navFail,
    items,
    measuredKeys,
  };
}

export async function seedNotifications(emulatorHost = "127.0.0.1:8080") {
  const host = emulatorHost.replace(/^https?:\/\//, "");
  const emuUrl = `http://${host}/v1/projects/coway-2026/databases/(default)/documents`;
  const day = 86400000;
  const now = Date.now();
  const list = [
    [1, 3600000, "새 공식대리점 상담 신청"],
    [2, day + 3600000, "상담 자동 배정 대기"],
    [3, 7 * day, "새 상담 신청"],
  ];

  for (const [i, ago, title] of list) {
    const ts = new Date(now - ago).toISOString();
    try {
      await fetch(`${emuUrl}/operatorNotifications?documentId=ux-sweep-${i}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer owner",
        },
        body: JSON.stringify({
          fields: {
            type: { stringValue: i === 1 ? "lead_new" : "system" },
            title: { stringValue: title },
            message: { stringValue: "점검용 알림 본문입니다. 글자가 잘 보이는지 확인합니다." },
            isRead: { booleanValue: false },
            targetRoles: {
              arrayValue: {
                values: [
                  { stringValue: "president" },
                  { stringValue: "manager" },
                  { stringValue: "agent" },
                ],
              },
            },
            branchId: { nullValue: null },
            createdAt: { timestampValue: ts },
          },
        }),
      });
    } catch {}
  }
}

const NOTRANS = "*,*::before,*::after{transition:none!important;animation:none!important}";

export const EXTRA = `(() => {
  const visibleRect = ${visibleRect.toString()};
  const isRealOverlap = ${isRealOverlap.toString()};
  const sameLayer = ${sameLayer.toString()};
  const W = document.documentElement.clientWidth, clip = [], timeOnly = [], eng = [], overlap = [];
  const inScroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX === "auto" || s.overflowX === "scroll") return true; } return false; };
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden") continue;
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    const isHeroScrollCard = Boolean(el.closest && el.closest('[data-testid^="hero-scroll-card-"]'));
    if (cs.position !== "fixed" && r.right > W + 1 && !inScroller(el) && !isHeroScrollCard && !(el.parentElement && el.parentElement.getBoundingClientRect().right > W + 1) && !String(el.className).includes("watermark")) clip.push(el.tagName.toLowerCase() + "." + String(el.className).slice(0, 50) + " right=" + Math.round(r.right));
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
    if (!own) continue;
    if (/^(오전|오후)\\s?\\d{1,2}:\\d{2}$/.test(own) || /^\\d{1,2}:\\d{2}$/.test(own)) timeOnly.push(own);
    const isUserContent = Boolean(el.closest && el.closest("[data-user-content]"));
    if (!isUserContent && /^[A-Za-z][A-Za-z ,.'!?-]{11,}$/.test(own) && !/^(Coway|COWAY|LIVE|SMS|LMS|API|ICS|CSV|PDF|URL|OTP|ID)/.test(own)) eng.push(own.slice(0, 40));
  }

  const actSelector = "button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab]";
  const actEls = [];
  const viewportW = window.innerWidth || document.documentElement.clientWidth;
  const viewportH = window.innerHeight || document.documentElement.clientHeight;
  const layerMap = new Map();

  for (const el of document.querySelectorAll(actSelector)) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") <= 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;

    const clipRects = [];
    for (let cur = el.parentElement; cur; cur = cur.parentElement) {
      const s = getComputedStyle(cur);
      if (s.overflowX !== "visible" || s.overflowY !== "visible") {
        clipRects.push(cur.getBoundingClientRect());
      }
    }
    const vis = visibleRect(r, clipRects);
    if (!vis) continue;

    const midX = (vis.left + vis.right) / 2;
    const midY = (vis.top + vis.bottom) / 2;
    let hitSelfOrOther = null;
    if (midX >= 0 && midX <= viewportW && midY >= 0 && midY <= viewportH) {
      const topEl = document.elementFromPoint(midX, midY);
      hitSelfOrOther = Boolean(topEl && (topEl === el || el.contains(topEl)));
    }

    const layerRoot = (() => {
      for (let cur = el; cur; cur = cur.parentElement) {
        const s = getComputedStyle(cur);
        if (s.position === "fixed" || s.position === "sticky") return cur;
        if (cur.matches && (cur.matches("[role=dialog], [data-radix-popper-content-wrapper]") || cur.matches("[aria-modal=true]"))) return cur;
      }
      return null;
    })();
    let layerId = null;
    if (layerRoot) {
      if (!layerMap.has(layerRoot)) {
        layerMap.set(layerRoot, layerMap.size);
      }
      layerId = layerMap.get(layerRoot);
    }
    const firstCls = (typeof el.className === "string" ? el.className.trim().split(/\\s+/)[0] : "") || "";
    const text20 = (el.innerText || el.textContent || el.value || el.placeholder || "").replace(/\\s+/g, " ").trim().slice(0, 20);
    actEls.push({ el, r, vis, hitSelfOrOther, layerId, tag: el.tagName.toLowerCase(), firstCls, text20 });
  }

  const seenOverlap = new Set();
  for (let i = 0; i < actEls.length; i++) {
    for (let j = i + 1; j < actEls.length; j++) {
      const a = actEls[i], b = actEls[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (!sameLayer(a, b)) continue;

      let aHit = a.hitSelfOrOther;
      if (aHit === false && a.vis) {
        const midX = (a.vis.left + a.vis.right) / 2;
        const midY = (a.vis.top + a.vis.bottom) / 2;
        if (midX >= 0 && midX <= viewportW && midY >= 0 && midY <= viewportH) {
          const topEl = document.elementFromPoint(midX, midY);
          if (topEl && (topEl === b.el || b.el.contains(topEl))) {
            aHit = true;
          }
        }
      }
      let bHit = b.hitSelfOrOther;
      if (bHit === false && b.vis) {
        const midX = (b.vis.left + b.vis.right) / 2;
        const midY = (b.vis.top + b.vis.bottom) / 2;
        if (midX >= 0 && midX <= viewportW && midY >= 0 && midY <= viewportH) {
          const topEl = document.elementFromPoint(midX, midY);
          if (topEl && (topEl === a.el || a.el.contains(topEl))) {
            bHit = true;
          }
        }
      }

      if (isRealOverlap({ vis: a.vis, hitSelfOrOther: aHit }, { vis: b.vis, hitSelfOrOther: bHit })) {
        const descA = a.tag + (a.firstCls ? "." + a.firstCls : "") + "『" + a.text20 + "』";
        const descB = b.tag + (b.firstCls ? "." + b.firstCls : "") + "『" + b.text20 + "』";
        const pairKey = [descA, descB].sort().join("×");
        if (!seenOverlap.has(pairKey)) {
          seenOverlap.add(pairKey);
          overlap.push(descA + "×" + descB);
        }
      }
    }
  }

  return { clip: clip.slice(0, 8), timeOnly: [...new Set(timeOnly)].slice(0, 8), eng: [...new Set(eng)].slice(0, 8), overlap: overlap.slice(0, 8) };
})()`;

export async function runUxSweep({ browser, base, login, wrapPageGoto, routes, seedNotifications: doSeed, outDir }) {
  if (doSeed) {
    await doSeed();
  }

  let auditCode = "";
  try {
    auditCode = fs.readFileSync(AUDIT_PATH, "utf8").replace(/^\s*\/\/.*$/gm, "").trim().replace(/;\s*$/, "");
  } catch (err) {
    console.error(`[ux-sweep] Failed to read ${AUDIT_PATH}: ${err.message}`);
  }

  const pageRoutes = (routes || []).filter((x) => x.kind === "page");
  const rawResults = {};

  for (const [vp, size] of [["pc", { width: 1280, height: 900 }], ["m375", { width: 375, height: 812 }]]) {
    const ctx = await browser.newContext({ viewport: size, isMobile: vp === "m375" });
    const page = wrapPageGoto ? wrapPageGoto(await ctx.newPage()) : await ctx.newPage();
    const pg = page;
    let errs = [];
    page.on("console", (m) => {
      if (m.type() === "error") errs.push(m.text().slice(0, 140));
    });
    page.on("pageerror", (err) => {
      errs.push(String(err?.message || err).slice(0, 140));
    });
    page.on("response", (r) => {
      if (r.status() >= 500) {
        try {
          const pathOnly = new URL(r.url()).pathname;
          errs.push(`HTTP ${r.status()} ${pathOnly}`.slice(0, 80));
        } catch {
          errs.push(`HTTP ${r.status()} ${r.url().split("?")[0]}`.slice(0, 80));
        }
      }
    });
    page.on("dialog", (d) => d.dismiss().catch(() => {}));

    if (login) {
      await login(page, base);
    }

    const measure = async (key) => {
      await pg.addStyleTag({ content: NOTRANS }).catch(() => {});
      await pg.waitForTimeout(500);
      const c = auditCode
        ? await pg.evaluate(`(${auditCode})(${JSON.stringify(key)})`).catch((e) => ({ n: -1, out: [String(e).slice(0, 80)] }))
        : { n: 0, out: [] };
      const x = await pg.evaluate(EXTRA).catch(() => ({ clip: [], timeOnly: [], eng: [], overlap: [] }));
      rawResults[key] = toMeasureRecord(c, x, errs);
      errs = [];
    };

    for (const theme of ["light", "green", "dark"]) {
      await pg.goto(`${base}/admin`, { waitUntil: "domcontentloaded" }).catch(() => {});
      await pg.evaluate((t) => localStorage.setItem("admin-theme", t), theme).catch(() => {});

      for (const r of pageRoutes) {
        const name = r.path.replace("/admin", "") || "/";
        const routeKey = `${vp}:${theme}:${name}`;
        try {
          await pg.goto(`${base}${r.path}`, { waitUntil: "domcontentloaded", timeout: 20000 });
          await pg.waitForTimeout(1800);
        } catch {
          rawResults[routeKey] = { error: "이동 실패" };
          continue;
        }

        await measure(routeKey);

        const tabList = TAB_TARGETS[r.path];
        if (tabList && tabList.length > 0) {
          const mainArea = pg.locator("main, [role=main]").first();
          const targetRoot = (await mainArea.count()) ? mainArea : pg;
          for (const tabLabel of tabList) {
            const tabKey = `${vp}:${theme}:${name}#${tabLabel}`;
            const btn = targetRoot.locator(`button:has-text('${tabLabel}')`).first();
            if (await btn.count()) {
              await btn.click().catch(() => {});
              await pg.waitForTimeout(600);
              await measure(tabKey);
            } else {
              rawResults[tabKey] = { error: `${tabKey} 탭 없음` };
            }
          }
        }

        const dialogList = DIALOG_TARGETS.filter((d) => d.path === "*" ? r.path === "/admin" : d.path === r.path);
        for (const diag of dialogList) {
          if (diag.path !== "*") {
            try {
              await pg.goto(`${base}${diag.path}`, { waitUntil: "domcontentloaded", timeout: 20000 });
              await pg.waitForTimeout(1000);
            } catch {}
          }
          const openBtn = pg.locator(diag.open).first();
          let btnVisible = false;
          try {
            await openBtn.waitFor({ state: "visible", timeout: 5000 });
            btnVisible = true;
          } catch {
            btnVisible = false;
          }

          if (!btnVisible) {
            rawResults[`${vp}:${theme}:[${diag.key}]`] = {
              error: `${vp}:${theme}:[${diag.key}] 여는 버튼 없음`,
            };
            continue;
          }

          await openBtn.click().catch(() => {});
          await pg.waitForTimeout(1000);
          await measure(`${vp}:${theme}:[${diag.key}]`);
          if (diag.tabs && diag.tabs.length > 0) {
            for (const tabLabel of diag.tabs) {
              const subTabBtn = pg.locator(`button:has-text('${tabLabel}')`).first();
              if (await subTabBtn.count()) {
                await subTabBtn.click().catch(() => {});
                await pg.waitForTimeout(600);
                await measure(`${vp}:${theme}:[${diag.key}#${tabLabel}]`);
              } else {
                rawResults[`${vp}:${theme}:[${diag.key}#${tabLabel}]`] = { error: `${diag.key}#${tabLabel} 탭 없음` };
              }
            }
          }
          if (diag.inline) {
            const targetUrl = diag.path === "*" ? `${base}${r.path}` : `${base}${diag.path}`;
            await pg.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => {});
            await pg.waitForTimeout(600);
          } else {
            await pg.keyboard.press("Escape").catch(() => {});
            let closed = false;
            try {
              await openBtn.page().waitForFunction(
                (sel) => {
                  const el = document.querySelector(sel);
                  if (!el) return true;
                  const rect = el.getBoundingClientRect();
                  return rect.width === 0 && rect.height === 0;
                },
                "[role=dialog], .category-modal-backdrop, .admin-catalog-form-container, .admin-drawer-overlay",
                { timeout: 3000 }
              );
              closed = true;
            } catch {
              // try checking if any visible dialog-like elements remain
              const anyModal = pg.locator("[role=dialog], .category-modal-backdrop, .admin-catalog-form-container").first();
              if (await anyModal.count() && await anyModal.isVisible().catch(() => false)) {
                closed = false;
              } else {
                closed = true;
              }
            }
            if (!closed) {
              rawResults[`${vp}:${theme}:[${diag.key}] 닫기 실패`] = { error: `${diag.key} 닫기 실패` };
            }
            await pg.waitForTimeout(400);
          }
        }

        if (r.path === "/admin") {
          const bell = pg.locator("button[aria-label*='알림'], button:has(svg.lucide-bell)").first();
          if (await bell.count()) {
            await bell.click().catch(() => {});
            await pg.waitForTimeout(1200);
            await measure(`${vp}:${theme}:[알림창]`);
            if (outDir) await pg.screenshot({ path: path.join(outDir, `${vp}_${theme}_bell.png`) }).catch(() => {});
            await pg.keyboard.press("Escape").catch(() => {});
          }
        }

        if (r.path === "/admin/customers") {
          const add = pg.locator("button:has-text('신규 고객 등록')").first();
          if (await add.count()) {
            await add.click().catch(() => {});
            await pg.waitForTimeout(1200);
            await measure(`${vp}:${theme}:[신규등록창]`);
            if (outDir) await pg.screenshot({ path: path.join(outDir, `${vp}_${theme}_newlead.png`) }).catch(() => {});
            await pg.keyboard.press("Escape").catch(() => {});
            try {
              await pg.locator(".admin-manual-lead-overlay").first().waitFor({ state: "hidden", timeout: 3000 });
            } catch {
              const closeBtn = pg.locator("button[aria-label='닫기']").first();
              if (await closeBtn.count()) {
                await closeBtn.click().catch(() => {});
              }
              try {
                await pg.locator(".admin-manual-lead-overlay").first().waitFor({ state: "hidden", timeout: 3000 });
              } catch {
                rawResults[`${vp}:${theme}:[신규등록창] 닫기 실패`] = { error: "신규등록창 닫기 실패" };
              }
            }
            await pg.waitForTimeout(500);
          }

          // 상세 창 열기 전 열려 있는 덮개 확인 및 닫기
          for (const overlaySel of [".admin-manual-lead-overlay", ".admin-drawer-overlay"]) {
            const overlay = pg.locator(overlaySel).first();
            if (await overlay.count() && await overlay.isVisible().catch(() => false)) {
              await pg.keyboard.press("Escape").catch(() => {});
              await overlay.waitFor({ state: "hidden", timeout: 3000 }).catch(() => {});
            }
          }

          let opened = false;
          let drawer = null;

          // 1) 칸반 카드 먼저 시도 (기본 탭이 칸반)
          try {
            const firstCard = pg.locator("[data-lead-card]").first();
            await firstCard.waitFor({ state: "visible", timeout: 10000 });
            await firstCard.click({ position: { x: 12, y: 12 } }).catch(() => {});
            const title = pg.getByText(/고객 상담 관리$/).first();
            await title.waitFor({ state: "visible", timeout: 5000 });
            drawer = pg.locator(".admin-drawer-panel").first();
            await drawer.locator("button:has-text('견적')").first().waitFor({ state: "visible", timeout: 5000 });
            opened = true;
          } catch {}

          // 2) 실패하면 표 경로 시도
          if (!opened) {
            const tab = pg.locator("button:has-text('고객 목록')").first();
            if (await tab.count()) {
              await tab.click().catch(() => {});
            }
            try {
              const firstRow = pg.locator("table tbody tr").first();
              await firstRow.waitFor({ state: "visible", timeout: 10000 });
              await pg.locator("table tbody tr >> td:nth-child(2)").first().click().catch(() => {});
              const title = pg.getByText(/고객 상담 관리$/).first();
              await title.waitFor({ state: "visible", timeout: 5000 });
              drawer = pg.locator(".admin-drawer-panel").first();
              await drawer.locator("button:has-text('견적')").first().waitFor({ state: "visible", timeout: 5000 });
              opened = true;
            } catch {}
          }

          if (opened && drawer) {
            await pg.waitForTimeout(800);
            for (const t of ["인테이크", "견적", "예약"]) {
              const tb = drawer.locator(`button:has-text('${t}')`).first();
              if (await tb.count()) {
                await tb.click().catch(() => {});
                await pg.waitForTimeout(1000);
              }
              await measure(`${vp}:${theme}:[상세-${t}]`);
              if (outDir) await pg.screenshot({ path: path.join(outDir, `${vp}_${theme}_drawer_${t}.png`) }).catch(() => {});
            }
            await pg.keyboard.press("Escape").catch(() => {});
          } else {
            rawResults[`${vp}:${theme}:[상세] 드로어 열기 실패`] = { error: "드로어 열기 실패" };
          }
        }
      }
    }

    await ctx.close().catch(() => {});
  }

  return summarizeUxSweep(rawResults);
}
