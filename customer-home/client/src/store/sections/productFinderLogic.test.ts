import { describe, it, expect } from "vitest";
import {
  recommendProducts,
  availableNeeds,
  availableSpaces,
  ALL_SPACES,
  NEED_CATEGORY_MAP,
  SPACE_CATEGORY_MAP,
} from "./productFinderLogic";

describe("productFinderLogic", () => {
  // 운영 분류별 제품 수 픽스처
  const OFFICIAL_COUNTS: Record<string, number> = {
    정수기: 29, 공기청정기: 23, 비데: 12, 매트리스: 9, 인덕션: 8,
    연수기: 3, 의류청정기: 2, 안마의자: 6, 침대프레임: 17, 에어컨: 1,
    가습기: 3, "원바디 매트리스": 2, 제습기: 6, 안마베드: 4, 음식물처리기: 2,
  };

  const officialProducts = Object.entries(OFFICIAL_COUNTS).flatMap(([category, count]) =>
    Array.from({ length: count }, (_, i) => ({
      id: `${category}-${i + 1}`,
      name: `${category} 모델 ${i + 1}`,
      category,
    }))
  );

  const sampleProducts = [
    { id: "p1", name: "아이콘 정수기 2", category: "정수기" },
    { id: "p2", name: "마이한뼘 정수기 슬림", category: "정수기" },
    { id: "p3", name: "노블 공기청정기2", category: "공기청정기" },
    { id: "p4", name: "룰루 비데 더블케어", category: "비데" },
    { id: "p5", name: "비렉스 스마트 매트리스", category: "매트리스" },
    { id: "p6", name: "노블 인덕션 프리덤", category: "인덕션" },
    { id: "p7", name: "스탠드 대용량 정수기", category: "정수기" },
    { id: "p8", name: "비렉스 페블체어", category: "안마의자" },
  ];

  it("선택이 없으면 기본 상위 3개 반환 (중복 없음)", () => {
    const res = recommendProducts(sampleProducts, {}, 3);
    expect(res).toHaveLength(3);
    expect(res.map((p) => p.id)).toEqual(["p1", "p2", "p3"]);
  });

  it("need='물' 선택 시 정수기·연수기 카테고리만 추천", () => {
    const res = recommendProducts(sampleProducts, { need: "물" }, 3);
    expect(res).toHaveLength(3);
    for (const p of res) {
      expect(["정수기", "연수기"]).toContain(p.category);
    }
  });

  it("need='공기' 선택 시 공기 카테고리 추천", () => {
    const res = recommendProducts(sampleProducts, { need: "공기" }, 1);
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe("p3");
  });

  it("need='물' + household='1' 일 때 슬림 모델명 우선 점수", () => {
    const res = recommendProducts(sampleProducts, { need: "물", household: "1" }, 3);
    expect(res[0].id).toBe("p2");
  });

  it("need='물' + household='3+' 일 때 대용량 모델명 우선 점수", () => {
    const res = recommendProducts(sampleProducts, { need: "물", household: "3+" }, 3);
    expect(res[0].id).toBe("p7");
  });

  it("모든 공간×보이는 고민 조합이 결과 1개 이상이고 결과 분류가 전부 교집합 안", () => {
    for (const space of ALL_SPACES) {
      const needs = availableNeeds(space, officialProducts);
      expect(needs.length).toBeGreaterThanOrEqual(1);
      for (const need of needs) {
        const res = recommendProducts(officialProducts, { space, need }, 3);
        expect(res.length).toBeGreaterThanOrEqual(1);
        const intersection = NEED_CATEGORY_MAP[need].filter((c) =>
          SPACE_CATEGORY_MAP[space].includes(c)
        );
        for (const p of res) {
          expect(intersection).toContain(p.category);
        }
      }
    }
  });

  it("욕실 선택 시 수면·요리·휴식 숨김 (위생·물만 노출)", () => {
    const bathroomNeeds = availableNeeds("욕실", officialProducts);
    expect(bathroomNeeds).not.toContain("수면");
    expect(bathroomNeeds).not.toContain("요리");
    expect(bathroomNeeds).not.toContain("휴식");
    expect(bathroomNeeds).not.toContain("공기");
    expect(bathroomNeeds).toContain("위생");
    expect(bathroomNeeds).toContain("물");
  });

  it("욕실→침실 전환 시 '물' 고민 해제 대상(침실에는 물 없음)", () => {
    const bedroomNeeds = availableNeeds("침실", officialProducts);
    expect(bedroomNeeds).not.toContain("물");
    expect(bedroomNeeds).toContain("수면");
    expect(bedroomNeeds).toContain("공기");
    expect(bedroomNeeds).toContain("위생");
  });

  it("안마의자가 거실+휴식에서 추천됨", () => {
    const res = recommendProducts(officialProducts, { space: "거실", need: "휴식" }, 6);
    expect(res.some((p) => p.category === "안마의자")).toBe(true);
  });

  it("채우기 제거 — 맞는 제품이 2개면 2개만 반환 (임의 제품으로 3개 채우지 않음)", () => {
    const twoMatches = [
      { id: "c1", name: "의류청정기 A", category: "의류청정기" },
      { id: "c2", name: "의류청정기 B", category: "의류청정기" },
      { id: "w1", name: "정수기 C", category: "정수기" },
      { id: "w2", name: "정수기 D", category: "정수기" },
    ];
    // 침실 + 위생 -> 의류청정기만 해당
    const res = recommendProducts(twoMatches, { space: "침실", need: "위생" }, 3);
    expect(res).toHaveLength(2);
    expect(res.map((p) => p.id)).toEqual(["c1", "c2"]);
  });

  it("조건에 맞는 제품이 0개면 빈 배열 반환", () => {
    const res = recommendProducts(sampleProducts, { space: "욕실", need: "수면" }, 3);
    expect(res).toEqual([]);
  });

  it("availableSpaces 도 선택된 need 에 맞는 공간만 필터링", () => {
    const restSpaces = availableSpaces("휴식", officialProducts);
    expect(restSpaces).toEqual(["거실"]);
    const cookSpaces = availableSpaces("요리", officialProducts);
    expect(cookSpaces).toEqual(["주방"]);
  });

  it("supports custom finder map parameter", () => {
    const customFinder = {
      needs: {
        물: ["정수기"],
        공기: ["공기청정기"],
        위생: ["비데"],
        수면: ["매트리스"],
        요리: ["인덕션"],
        휴식: ["안마의자"],
      },
      spaces: {
        주방: ["정수기"],
        거실: ["공기청정기"],
        욕실: ["비데"],
        침실: ["매트리스"],
      },
    };
    const res = recommendProducts(sampleProducts, { space: "주방", need: "물" }, 3, customFinder);
    expect(res.every((p) => p.category === "정수기")).toBe(true);
    const spaces = availableSpaces("물", sampleProducts, customFinder);
    expect(spaces).toEqual(["주방"]);
  });
});
