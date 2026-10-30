import { describe, it, expect } from "vitest";
import { resolveHeroCopy, splitHeadline, DEFAULT_HERO_HEADLINE, DEFAULT_HERO_EYEBROW, DEFAULT_HERO_STAT_LINE } from "./heroCopy";

describe("resolveHeroCopy", () => {
  it("설정 헤드라인이 슬라이드보다 우선", () => {
    const res = resolveHeroCopy({
      config: { heroCopy: { headline: "관리자 설정 헤드라인" } },
      slide: { headline: "슬라이드 헤드라인" },
    });
    expect(res.headline).toBe("관리자 설정 헤드라인");
  });

  it("설정이 null 이면 슬라이드", () => {
    const res = resolveHeroCopy({
      config: { heroCopy: { headline: null } },
      slide: { headline: "슬라이드 헤드라인" },
    });
    expect(res.headline).toBe("슬라이드 헤드라인");
  });

  it("둘 다 없으면 기본값", () => {
    const res = resolveHeroCopy({
      config: { heroCopy: null },
      slide: null,
    });
    expect(res.headline).toBe(DEFAULT_HERO_HEADLINE);
    expect(res.eyebrow).toBe(DEFAULT_HERO_EYEBROW);
    expect(res.statLine).toBe(DEFAULT_HERO_STAT_LINE);
  });

  it("prop 이 있으면 설정이나 슬라이드보다 최우선", () => {
    const res = resolveHeroCopy({
      prop: { headline: "Prop 헤드라인" },
      config: { heroCopy: { headline: "관리자 헤드라인" } },
      slide: { headline: "슬라이드 헤드라인" },
    });
    expect(res.headline).toBe("Prop 헤드라인");
  });

  it("defaults 가 주어지면 기본값을 대체", () => {
    const res = resolveHeroCopy({
      config: { heroCopy: null },
      slide: null,
      defaults: {
        eyebrow: "대체 윗줄",
        headline: "대체 큰 제목",
        statLine: "대체 아랫줄",
      },
    });
    expect(res.eyebrow).toBe("대체 윗줄");
    expect(res.headline).toBe("대체 큰 제목");
    expect(res.statLine).toBe("대체 아랫줄");
  });
});

describe("splitHeadline", () => {
  it("'약정 끝난 정수기,\\n소개만 해도 수수료.' -> 줄 2개·마지막 단어 '수수료.'", () => {
    const res = splitHeadline("약정 끝난 정수기,\n소개만 해도 수수료.");
    expect(res.lines).toHaveLength(2);
    expect(res.lines).toEqual(["약정 끝난 정수기,", "소개만 해도 수수료."]);
    expect(res.leadLines).toEqual(["약정 끝난 정수기,"]);
    expect(res.lastLineRest).toBe("소개만 해도");
    expect(res.lastWord).toBe("수수료.");
  });

  it("한 단어 헤드라인", () => {
    const res = splitHeadline("수수료");
    expect(res.lines).toHaveLength(1);
    expect(res.lines).toEqual(["수수료"]);
    expect(res.leadLines).toEqual([]);
    expect(res.lastLineRest).toBe("");
    expect(res.lastWord).toBe("수수료");
  });

  it("앞뒤 공백이 포함된 경우 올바르게 trim 처리", () => {
    const res = splitHeadline("  약정 끝난 정수기,  \n  소개만 해도 수수료.  ");
    expect(res.lines).toHaveLength(2);
    expect(res.lines).toEqual(["약정 끝난 정수기,", "소개만 해도 수수료."]);
    expect(res.lastWord).toBe("수수료.");
  });

  it("빈 문자열인 경우 안전하게 빈 결과 반환", () => {
    const res = splitHeadline("");
    expect(res.lines).toEqual([]);
    expect(res.lastWord).toBe("");
  });
});
