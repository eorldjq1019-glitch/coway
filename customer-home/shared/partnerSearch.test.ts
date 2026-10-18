import { describe, it, expect } from "vitest";
import { searchPartnerRows, type PartnerSearchRow } from "./partnerSearch.js";

const rows: PartnerSearchRow[] = [
  { code: "CWAAA111", ownerName: "김철수", label: "강남", enabled: true },
  { code: "CWBBB222", ownerName: "김철수", label: "분당", enabled: true },
  { code: "CWCCC333", ownerName: "이영희", label: null, enabled: true },
  { code: "CWDDD444", ownerName: "박민수", label: null, enabled: false },
  { code: "CWEEE555", ownerName: null, label: null, enabled: true },
];

describe("수기등록 추천인 파트너 검색", () => {
  it("1. 이름으로 찾는다", () => {
    const found = searchPartnerRows(rows, "이영희");
    expect(found).toHaveLength(1);
    expect(found[0].code).toBe("CWCCC333");
  });

  it("2. 파트너스 코드로도 찾는다", () => {
    const found = searchPartnerRows(rows, "CWCCC333");
    expect(found.map((r) => r.code)).toEqual(["CWCCC333"]);
  });

  it("3. 동명이인은 둘 다 나오고 코드로 구분된다", () => {
    const found = searchPartnerRows(rows, "김철수");
    expect(found).toHaveLength(2);
    expect(found.every((r) => r.isAmbiguous)).toBe(true);
    expect(found.map((r) => r.displayLabel)).toEqual(["김철수 · CWAAA111", "김철수 · CWBBB222"]);
  });

  it("4. 동명이인 중 코드로 한 명만 찾아도 겹침 표시는 유지된다", () => {
    // 결과가 한 건이라고 안심하면 안 된다. 같은 이름이 또 있다는 사실을 화면이 알아야 한다.
    const found = searchPartnerRows(rows, "CWAAA111");
    expect(found).toHaveLength(1);
    expect(found[0].isAmbiguous).toBe(true);
  });

  it("5. 겹치지 않는 이름은 겹침 표시가 없다", () => {
    expect(searchPartnerRows(rows, "이영희")[0].isAmbiguous).toBe(false);
  });

  it("6. 비활성 파트너는 기본으로 빠진다", () => {
    expect(searchPartnerRows(rows, "박민수")).toHaveLength(0);
    expect(searchPartnerRows(rows, "박민수", { includeDisabled: true })).toHaveLength(1);
  });

  it("7. 코드가 정확히 일치하면 맨 위로 올린다", () => {
    const many: PartnerSearchRow[] = [
      { code: "CW111ABC", ownerName: "가나다", label: null, enabled: true },
      { code: "ABC", ownerName: "라마바", label: null, enabled: true },
    ];
    expect(searchPartnerRows(many, "ABC")[0].code).toBe("ABC");
  });

  it("8. 빈 검색어는 활성 파트너만 이름순으로 최대 10명 반환하고 비활성은 제외한다", () => {
    const found = searchPartnerRows(rows, "");
    expect(found).toHaveLength(4);
    // 비활성 박민수(CWDDD444)는 제외
    expect(found.some((r) => r.code === "CWDDD444")).toBe(false);
    expect(found.map((r) => r.code)).toEqual(["CWAAA111", "CWBBB222", "CWCCC333", "CWEEE555"]);

    // 공백만 있는 검색어도 동일
    expect(searchPartnerRows(rows, "   ")).toEqual(found);

    // 15명 활성 파트너가 있을 때 빈 검색어 기본 limit 10명 적용
    const fifteen = Array.from({ length: 15 }, (_, i) => ({
      code: `CODE${String(i).padStart(2, "0")}`,
      ownerName: `파트너${String(i).padStart(2, "0")}`,
      label: null,
      enabled: true,
    }));
    expect(searchPartnerRows(fifteen, "")).toHaveLength(10);
  });

  it("9. 대소문자와 공백은 무시한다", () => {
    expect(searchPartnerRows(rows, "cwccc333")).toHaveLength(1);
    expect(searchPartnerRows(rows, " 이 영 희 ")).toHaveLength(1);
  });

  it("10. 이름이 없는 파트너도 코드로 찾히고 문구가 깨지지 않는다", () => {
    const found = searchPartnerRows(rows, "CWEEE555");
    expect(found[0].displayLabel).toBe("이름 없음 · CWEEE555");
    expect(found[0].isAmbiguous).toBe(false);
  });

  it("11. 결과 개수를 제한한다", () => {
    const many = Array.from({ length: 50 }, (_, i) => ({
      code: `CW${String(i).padStart(6, "0")}`, ownerName: `파트너${i}`, label: null, enabled: true,
    }));
    expect(searchPartnerRows(many, "파트너")).toHaveLength(20);
    expect(searchPartnerRows(many, "파트너", { limit: 5 })).toHaveLength(5);
  });
});
