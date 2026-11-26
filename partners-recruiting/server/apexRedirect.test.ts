import { describe, it, expect } from "vitest";
import { apexRedirectResponse, APEX_HSTS_VALUE } from "./apexRedirect";

describe("APEXHSTS1 apexRedirectResponse", () => {
  it("루트 주소는 good. 으로 308 이동하고 경로·쿼리를 유지하며 HSTS preload 헤더를 붙인다", () => {
    const res = apexRedirectResponse("https://cowaygoodlife.kr/apply?utm_source=x");
    expect(res?.status).toBe(308);
    expect(res?.headers.get("Location")).toBe("https://good.cowaygoodlife.kr/apply?utm_source=x");
    expect(res?.headers.get("Strict-Transport-Security")).toBe("max-age=31536000; includeSubDomains; preload");
  });

  it("www 주소도 good. 첫 화면으로 308 이동한다", () => {
    const res = apexRedirectResponse("https://www.cowaygoodlife.kr/");
    expect(res?.status).toBe(308);
    expect(res?.headers.get("Location")).toBe("https://good.cowaygoodlife.kr/");
    expect(res?.headers.get("Strict-Transport-Security")).toBe("max-age=31536000; includeSubDomains; preload");
  });

  it("good·coway·vercel 미리보기·비슷한 이름 주소는 건드리지 않는다", () => {
    expect(apexRedirectResponse("https://good.cowaygoodlife.kr/")).toBeUndefined();
    expect(apexRedirectResponse("https://coway.cowaygoodlife.kr/apply")).toBeUndefined();
    expect(apexRedirectResponse("https://eorldjq1019-glitch-coway-124d.vercel.app/")).toBeUndefined();
    expect(apexRedirectResponse("https://evilcowaygoodlife.kr/")).toBeUndefined();
  });

  it("HSTS 값은 1년·하위 주소 포함·preload 이다", () => {
    expect(APEX_HSTS_VALUE).toBe("max-age=31536000; includeSubDomains; preload");
  });
});
