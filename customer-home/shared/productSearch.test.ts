import { describe, it, expect } from "vitest";
import { searchProducts, type ProductSearchItem } from "./productSearch.js";

const sampleProducts: ProductSearchItem[] = [
  { id: "p1", name: "코웨이 노블 정수기 빌트인", model: "CHP-2430N", monthlyFee: 38900 },
  { id: "p2", name: "노블 가습기", model: "AM-1221I", monthlyFee: 29900 },
  { id: "p3", name: "아이콘 정수기 2", model: "CHP-7211N", monthlyFee: 31900 },
  { id: "p4", name: "비렉스 안마의자", model: "MC-P02", monthlyFee: 49900 },
  { id: "p5", name: "노블 공기청정기", model: "AP-2021A", monthlyFee: 35900 },
];

describe("searchProducts", () => {
  it("1. '노블' 검색 시 이름에 노블이 포함된 제품만 찾고 시작 일치를 우선한다", () => {
    const results = searchProducts(sampleProducts, "노블");
    expect(results).toHaveLength(3);
    expect(results.every((p) => p.name.includes("노블"))).toBe(true);
    // '노블'로 시작하는 제품이 '코웨이 노블'보다 앞에 온다
    expect(results[0].name.startsWith("노블")).toBe(true);
    expect(results[1].name.startsWith("노블")).toBe(true);
    expect(results[2].name).toBe("코웨이 노블 정수기 빌트인");
  });

  it("2. 'chp' 소문자 검색 시 대소문자 무시하고 모델 CHP-… 제품을 일치시킨다", () => {
    const results = searchProducts(sampleProducts, "chp");
    expect(results).toHaveLength(2);
    expect(results.map((p) => p.id)).toEqual(expect.arrayContaining(["p1", "p3"]));
  });

  it("3. 공백이 섞여도 무시하고 검색한다", () => {
    const results = searchProducts(sampleProducts, " 노 블 ");
    expect(results).toHaveLength(3);
  });

  it("4. 빈 검색어면 처음 limit 개를 이름순으로 반환한다", () => {
    const results = searchProducts(sampleProducts, "", 3);
    expect(results).toHaveLength(3);
    const sortedNames = [...sampleProducts].sort((a, b) => a.name.localeCompare(b.name, "ko")).slice(0, 3).map((p) => p.name);
    expect(results.map((p) => p.name)).toEqual(sortedNames);
  });

  it("5. 공백만 있는 검색어도 빈 검색어로 처리되어 limit 개를 반환한다", () => {
    const results = searchProducts(sampleProducts, "   ", 2);
    expect(results).toHaveLength(2);
  });

  it("6. 결과 개수 상한(limit)을 준수한다", () => {
    const many: ProductSearchItem[] = Array.from({ length: 30 }, (_, i) => ({
      id: `prod_${i}`,
      name: `노블 제품 ${String(i).padStart(2, "0")}`,
      model: `MODEL-${i}`,
      monthlyFee: 10000 + i * 1000,
    }));
    expect(searchProducts(many, "노블", 10)).toHaveLength(10);
    expect(searchProducts(many, "노블")).toHaveLength(20);
  });

  it("7. id로도 검색 가능하다", () => {
    const results = searchProducts(sampleProducts, "p4");
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("p4");
  });

  it("8. 일치하는 결과가 없으면 빈 배열을 반환한다", () => {
    expect(searchProducts(sampleProducts, "존재하지않는제품xyz")).toEqual([]);
  });
});
