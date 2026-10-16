import { describe, it, expect } from "vitest";
import { recommendProducts } from "./productFinderLogic";

describe("productFinderLogic", () => {
  const sampleProducts = [
    { id: "p1", name: "아이콘 정수기 2", category: "정수기" },
    { id: "p2", name: "마이한뼘 정수기 슬림", category: "정수기" },
    { id: "p3", name: "노블 공기청정기2", category: "공기청정기" },
    { id: "p4", name: "룰루 비데 더블케어", category: "비데" },
    { id: "p5", name: "비렉스 스마트 매트리스", category: "매트리스" },
    { id: "p6", name: "노블 인덕션 프리덤", category: "인덕션" },
    { id: "p7", name: "스탠드 대용량 정수기", category: "정수기" },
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

  it("need='공기' 선택 시 공기청정기 카테고리 추천", () => {
    const res = recommendProducts(sampleProducts, { need: "공기" }, 1);
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe("p3");
  });

  it("need='물' + household='1' 일 때 슬림 모델명 우선 점수", () => {
    const res = recommendProducts(sampleProducts, { need: "물", household: "1" }, 3);
    expect(res[0].id).toBe("p2"); // 마이한뼘 정수기 슬림
  });

  it("need='물' + household='3+' 일 때 대용량 모델명 우선 점수", () => {
    const res = recommendProducts(sampleProducts, { need: "물", household: "3+" }, 3);
    expect(res[0].id).toBe("p7"); // 스탠드 대용량 정수기
  });

  it("결과는 항상 최대 n개 이하 및 중복 없음", () => {
    const res = recommendProducts(sampleProducts, { need: "위생" }, 3);
    expect(res.length).toBeLessThanOrEqual(3);
    const ids = res.map((p) => p.id);
    const uniqueIds = Array.from(new Set(ids));
    expect(ids).toEqual(uniqueIds);
  });
});
