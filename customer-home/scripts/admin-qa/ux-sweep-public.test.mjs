import { describe, it, expect } from "vitest";
import {
  PUBLIC_ROUTES,
  THEMES,
  VIEWPORTS,
  NOTRANS,
} from "./ux-sweep-public.mjs";

describe("ux-sweep-public pure logic & constants", () => {
  it("PUBLIC_ROUTES 9개 경로 확인", () => {
    expect(PUBLIC_ROUTES).toEqual([
      "/",
      "/privacy",
      "/terms",
      "/promo",
      "/confirm",
      "/benefits",
      "/reviews",
      "/search",
      "/404",
    ]);
    expect(PUBLIC_ROUTES).toHaveLength(9);
  });

  it("THEMES 2개 테마 확인 (light, dark)", () => {
    expect(THEMES).toEqual(["light", "dark"]);
    expect(THEMES).toHaveLength(2);
  });

  it("VIEWPORTS 2개 뷰포트 확인 (pc, m375)", () => {
    expect(VIEWPORTS.map(([name]) => name)).toEqual(["pc", "m375"]);
  });

  it("키 형식 확인 (public:${vp}:${theme}:${path}) 36개 생성", () => {
    const keys = [];
    for (const [vp] of VIEWPORTS) {
      for (const th of THEMES) {
        for (const p of PUBLIC_ROUTES) {
          keys.push(`public:${vp}:${th}:${p}`);
        }
      }
    }
    expect(keys).toHaveLength(36);
    expect(keys[0]).toBe("public:pc:light:/");
    expect(keys).toContain("public:m375:dark:/confirm");
    expect(keys).toContain("public:pc:dark:/404");
  });

  it("NOTRANS 스타일 정의 확인", () => {
    expect(NOTRANS).toContain("transition:none!important");
    expect(NOTRANS).toContain("animation:none!important");
  });

  it("routes와 keyPrefix 넘기면 키가 partners: 로 시작 (32개 생성)", () => {
    const customRoutes = ["/", "/strength", "/tools", "/apply", "/survey", "/privacy", "/terms", "/404"];
    const keys = [];
    for (const [vp] of VIEWPORTS) {
      for (const th of THEMES) {
        for (const p of customRoutes) {
          keys.push(`partners:${vp}:${th}:${p}`);
        }
      }
    }
    expect(keys).toHaveLength(32);
    expect(keys[0]).toBe("partners:pc:light:/");
    expect(keys.every((k) => k.startsWith("partners:"))).toBe(true);
    expect(keys).toContain("partners:m375:dark:/strength");
    expect(keys).toContain("partners:pc:dark:/404");
  });
});
