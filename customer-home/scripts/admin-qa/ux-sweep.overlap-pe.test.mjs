import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { EXTRA } from "./ux-sweep.mjs";

describe("QAF3 — 눌리지 않는 요소(pointer-events none) 겹침 제외 시험", () => {
  function createTestDom(bodyHtml) {
    const dom = new JSDOM(`<!DOCTYPE html><html><body>${bodyHtml}</body></html>`);
    const doc = dom.window.document;
    Object.defineProperty(dom.window, "innerWidth", { value: 1024, configurable: true });
    Object.defineProperty(dom.window, "innerHeight", { value: 768, configurable: true });
    Object.defineProperty(doc.documentElement, "clientWidth", { value: 1024, configurable: true });
    Object.defineProperty(doc.documentElement, "clientHeight", { value: 768, configurable: true });
    return dom;
  }

  function setupLinks(dom, linkSelectors) {
    const doc = dom.window.document;
    const rect = { left: 10, top: 10, right: 110, bottom: 40, width: 100, height: 30 };
    const elements = linkSelectors.map((sel) => {
      const el = doc.querySelector(sel);
      if (!el) throw new Error(`Element ${sel} not found`);
      el.getBoundingClientRect = () => rect;
      return el;
    });

    doc.elementFromPoint = (x, y) => {
      for (let i = elements.length - 1; i >= 0; i--) {
        const el = elements[i];
        const cs = dom.window.getComputedStyle(el);
        if (cs.pointerEvents === "none") continue;
        const r = el.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
          return el;
        }
      }
      return null;
    };
    return elements;
  }

  function executeExtra(dom) {
    const fn = new Function("window", "document", "getComputedStyle", `return (${EXTRA})`);
    return fn(dom.window, dom.window.document, dom.window.getComputedStyle);
  }

  it("① 같은 자리에 겹친 링크 2개(둘 다 보통) → 겹침 1건", () => {
    const dom = createTestDom(`
      <a id="link1" href="#1" class="mt-1">자세히</a>
      <a id="link2" href="#2" class="mt-1">자세히</a>
    `);
    setupLinks(dom, ["#link1", "#link2"]);
    const res = executeExtra(dom);
    expect(res.overlap).toHaveLength(1);
    expect(res.overlap[0]).toContain("a.mt-1『자세히』×a.mt-1『자세히』");
  });

  it("② 하나에 pointer-events none → 0건", () => {
    const dom = createTestDom(`
      <a id="link1" href="#1" class="mt-1" style="pointer-events: none;">자세히</a>
      <a id="link2" href="#2" class="mt-1">자세히</a>
    `);
    setupLinks(dom, ["#link1", "#link2"]);
    const res = executeExtra(dom);
    expect(res.overlap).toHaveLength(0);
  });

  it("③ 부모가 pointer-events none 이고 링크는 상속 → 0건", () => {
    const dom = createTestDom(`
      <div style="pointer-events: none;">
        <a id="link1" href="#1" class="mt-1">자세히</a>
      </div>
      <a id="link2" href="#2" class="mt-1">자세히</a>
    `);
    setupLinks(dom, ["#link1", "#link2"]);
    const res = executeExtra(dom);
    expect(res.overlap).toHaveLength(0);
  });

  it("④ 부모 none 이지만 링크가 auto 로 되살림 → 다시 1건", () => {
    const dom = createTestDom(`
      <div style="pointer-events: none;">
        <a id="link1" href="#1" class="mt-1" style="pointer-events: auto;">자세히</a>
      </div>
      <a id="link2" href="#2" class="mt-1">자세히</a>
    `);
    setupLinks(dom, ["#link1", "#link2"]);
    const res = executeExtra(dom);
    expect(res.overlap).toHaveLength(1);
    expect(res.overlap[0]).toContain("a.mt-1『자세히』×a.mt-1『자세히』");
  });

  it("⑤ 정적 단언: EXTRA 에 isRealOverlap·visibleRect·elementFromPoint 및 pointerEvents === 'none' 포함", () => {
    expect(EXTRA).toContain("isRealOverlap");
    expect(EXTRA).toContain("visibleRect");
    expect(EXTRA).toContain("elementFromPoint");
    expect(EXTRA).toContain('cs.pointerEvents === "none"');
  });
});
