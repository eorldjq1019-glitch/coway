import { describe, it, expect, vi, afterEach } from "vitest";
import { waitForPageReady, collectVisitDataWithRetry } from "./live.mjs";
import { evaluateVisitViolations, collectVisitDataInBrowser, FEATURE_OFF_TEXT } from "./live-visit.mjs";

const OFF_BODY = "지금은 꺼져 있는 기능입니다\n개발자 화면에서 이 기능을 꺼 두었습니다. 켜려면 개발자에게 요청하세요.\n관리자 첫 화면으로";

function fakePage(text) {
  const calls = { wait: 0 };
  return {
    calls,
    locator: () => ({ innerText: async () => text }),
    waitForTimeout: async () => { calls.wait++; },
  };
}

describe("LIVEOFF1 꺼진 메뉴 안내 화면", () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it("안내 문구 상수", () => {
    expect(FEATURE_OFF_TEXT).toBe("지금은 꺼져 있는 기능입니다");
  });

  it("waitForPageReady: 꺼진 안내는 기다리지 않고 준비 완료", async () => {
    const page = fakePage(OFF_BODY);
    expect(await waitForPageReady(page, 90)).toBe(true);
    expect(page.calls.wait).toBe(0);
  });

  it("waitForPageReady: 준비 중 문구만 있으면 여전히 false", async () => {
    const page = fakePage("화면을 준비하고 있습니다");
    expect(await waitForPageReady(page, 3)).toBe(false);
  });

  it("collectVisitDataInBrowser: 안내 화면이면 featureOff 참, shell 거짓", () => {
    vi.stubGlobal("document", {
      body: { innerText: OFF_BODY },
      querySelector: () => null,
      documentElement: { classList: { contains: () => false } },
    });
    const data = collectVisitDataInBrowser();
    expect(data.featureOff).toBe(true);
    expect(data.shell).toBe(false);
    expect(data.loginScreen).toBe(false);
  });

  it("collectVisitDataWithRetry: 꺼진 화면은 역할 라벨을 기다리지 않는다", async () => {
    let n = 0;
    const page = {
      evaluate: async () => { n++; return { shell: false, loginScreen: false, roleLabel: "", darkApplied: false, featureOff: true }; },
      waitForTimeout: async () => {},
    };
    const data = await collectVisitDataWithRetry(page);
    expect(data.featureOff).toBe(true);
    expect(n).toBe(1);
  });

  it("evaluateVisitViolations: 꺼진 화면은 shell·라벨·다크 위반 0건", () => {
    const v = evaluateVisitViolations({ role: "president", theme: "dark", route: "/inbox", ready: true, shell: false, loginScreen: false, roleLabel: "", darkApplied: false, featureOff: true });
    expect(v).toEqual([]);
  });

  it("evaluateVisitViolations: 꺼진 화면이라도 로그인 화면이 보이면 auth_failed", () => {
    const v = evaluateVisitViolations({ role: "president", theme: "light", route: "/inbox", ready: true, shell: false, loginScreen: true, roleLabel: "", darkApplied: false, featureOff: true });
    expect(v.length).toBe(1);
    expect(v[0].kind).toBe("auth_failed");
  });

  it("evaluateVisitViolations: 켜진 화면에서 shell 이 없으면 예전처럼 auth_failed", () => {
    const v = evaluateVisitViolations({ role: "manager", theme: "light", route: "/inbox", ready: true, shell: false, loginScreen: false, roleLabel: "", darkApplied: false, featureOff: false });
    expect(v.length).toBe(1);
    expect(v[0].kind).toBe("auth_failed");
  });
});
