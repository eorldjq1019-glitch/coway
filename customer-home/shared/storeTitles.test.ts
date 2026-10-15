import { describe, expect, it } from "vitest";
import {
  truncateTitle,
  STORE_HOME_TITLE,
  storeCategoryTitle,
  storeProductTitle,
  STORE_BENEFITS_TITLE,
  STORE_REVIEWS_TITLE,
  storeSearchTitle,
  STORE_NOT_FOUND_TITLE,
} from "./storeTitles.js";

describe("shared/storeTitles", () => {
  it("각 함수 및 상수가 올바른 문자열을 반환함", () => {
    expect(STORE_HOME_TITLE).toBe("코웨이 공식대리점 온라인 쇼룸 | 렌탈 맞춤 상담");
    expect(storeCategoryTitle("정수기")).toBe("정수기 렌탈 제품 안내 | 코웨이 공식대리점");
    expect(storeProductTitle("아이콘 정수기2", "CHP-7211N")).toBe("아이콘 정수기2 (CHP-7211N) | 코웨이 공식대리점");
    expect(STORE_BENEFITS_TITLE).toBe("이달의 혜택 및 사은품 안내 | 코웨이 공식대리점");
    expect(STORE_REVIEWS_TITLE).toBe("고객 생생 후기 | 코웨이 공식대리점");
    expect(storeSearchTitle("비데")).toBe("‘비데’ 검색 결과 | 코웨이 공식대리점");
    expect(STORE_NOT_FOUND_TITLE).toBe("페이지를 찾을 수 없습니다 | 코웨이");
  });

  it("model 없음 또는 빈 문자열인 경우 괄호 없이 제품명만 표기됨", () => {
    expect(storeProductTitle("아이콘 정수기2")).toBe("아이콘 정수기2 | 코웨이 공식대리점");
    expect(storeProductTitle("아이콘 정수기2", "")).toBe("아이콘 정수기2 | 코웨이 공식대리점");
    expect(storeProductTitle("아이콘 정수기2", "   ")).toBe("아이콘 정수기2 | 코웨이 공식대리점");
    expect(storeProductTitle("아이콘 정수기2", null)).toBe("아이콘 정수기2 | 코웨이 공식대리점");
  });

  it("검색어가 빈 값 또는 공백인 경우 기본 검색 제목 반환", () => {
    expect(storeSearchTitle("")).toBe("검색 | 코웨이 공식대리점");
    expect(storeSearchTitle("   ")).toBe("검색 | 코웨이 공식대리점");
    expect(storeSearchTitle(null)).toBe("검색 | 코웨이 공식대리점");
    expect(storeSearchTitle(undefined)).toBe("검색 | 코웨이 공식대리점");
  });

  it("61자 이상인 경우 max 길이에 맞춰 말줄임표(…) 처리됨", () => {
    const longName = "A".repeat(65);
    const title = storeCategoryTitle(longName);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title.endsWith("…")).toBe(true);

    const manual = truncateTitle("1234567890".repeat(7), 60);
    expect(manual.length).toBe(60);
    expect(manual.endsWith("…")).toBe(true);
  });
});
