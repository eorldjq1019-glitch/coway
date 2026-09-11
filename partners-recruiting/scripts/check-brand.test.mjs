import { describe, it, expect } from "vitest";
import { checkBrandContent, checkBrandFiles } from "./check-brand.mjs";

describe("재발 방지 게이트 자기시험 (check-brand)", () => {
  it("1: <title>코웨이 파트너스</title> 검출", () => {
    const res = checkBrandContent("<title>코웨이 파트너스</title>");
    expect(res.ok).toBe(false);
    expect(res.matches.length).toBeGreaterThan(0);
  });

  it("2: <title>코웨이 파<!-- x -->트너스</title> 검출 (주석 쪼개기)", () => {
    const res = checkBrandContent("<title>코웨이 파<!-- x -->트너스</title>");
    expect(res.ok).toBe(false);
    expect(res.matches.length).toBeGreaterThan(0);
  });

  it("3: <h1>코웨이 <span>파</span>트너스</h1> 검출 (태그 쪼개기)", () => {
    const res = checkBrandContent("<h1>코웨이 <span>파</span>트너스</h1>");
    expect(res.ok).toBe(false);
    expect(res.matches.length).toBeGreaterThan(0);
  });

  it("4: <p>코웨이 파&nbsp;트너스</p> 검출 (엔티티 공백)", () => {
    const res = checkBrandContent("<p>코웨이 파&nbsp;트너스</p>");
    expect(res.ok).toBe(false);
    expect(res.matches.length).toBeGreaterThan(0);
  });

  it("5: <title>코웨이 더좋은 공식대리점</title> 통과", () => {
    const res = checkBrandContent("<title>코웨이 더좋은 공식대리점</title>");
    expect(res.ok).toBe(true);
    expect(res.matches.length).toBe(0);
  });

  it("6: 검사 대상 파일이 0개일 때 FAIL (통과가 아니다)", () => {
    const res = checkBrandFiles([]);
    expect(res.ok).toBe(false);
    expect(res.error).toContain("0");
  });

  it("7: JSON-LD <script type=\"application/ld+json\">{\"name\":\"코웨이 파트너스\"}</script> 검출", () => {
    const res = checkBrandContent(
      '<script type="application/ld+json">{"name":"코웨이 파트너스"}</script>'
    );
    expect(res.ok).toBe(false);
    expect(res.matches.length).toBeGreaterThan(0);
  });
});
