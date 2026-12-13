import { describe, it, expect } from "vitest";
import { detectColumnMap, normalizeHeader } from "./leadImportColumns";
import { buildImportRows, cleanPhoneCell, isValidKrPhone, parseReceivedAt, LEAD_IMPORT_NAME_FALLBACK } from "./leadImport";

describe("leadImportColumns.detectColumnMap", () => {
  it("maps common Korean sheet headers", () => {
    const map = detectColumnMap(["타임스탬프", "성함", "휴대폰 번호", "문의 내용", "관심 제품", "거주 지역"]);
    expect(map).toEqual({ receivedAt: 0, name: 1, phone: 2, note: 3, product: 4, region: 5 });
  });

  it("maps Meta lead-ads export headers", () => {
    const map = detectColumnMap(["id", "created_time", "ad_name", "campaign_name", "full_name", "phone_number"]);
    expect(map.phone).toBe(5);
    expect(map.name).toBe(4);
    expect(map.receivedAt).toBe(1);
    expect(map.campaign).toBe(3);
  });

  it("never maps one column to two fields and ignores unknown headers", () => {
    const map = detectColumnMap(["전화", "기타"]);
    expect(map).toEqual({ phone: 0 });
    expect(normalizeHeader(" Phone_Number ")).toBe("phonenumber");
  });
});

describe("leadImport helpers", () => {
  it("cleans Meta p:+82 phone format and validates Korean numbers", () => {
    expect(cleanPhoneCell("p:+821012345678")).toBe("01012345678");
    expect(cleanPhoneCell("010-1234-5678")).toBe("01012345678");
    expect(isValidKrPhone("01012345678")).toBe(true);
    expect(isValidKrPhone("021234567")).toBe(true);
    expect(isValidKrPhone("12345")).toBe(false);
  });

  it("parses sheet dates as Korea time", () => {
    expect(parseReceivedAt("2026-12-01 13:22:11")).toBe("2026-12-01T04:22:11.000Z");
    expect(parseReceivedAt("2026. 12. 1 오후 1:22:11")).toBe("2026-12-01T04:22:11.000Z");
    expect(parseReceivedAt("2026. 12. 1 오전 12:05:00")).toBe("2026-11-30T15:05:00.000Z");
    expect(parseReceivedAt("2026/12/01")).toBe("2026-11-30T15:00:00.000Z");
    expect(parseReceivedAt("2026-12-01T13:22:11+0900")).toBe("2026-12-01T04:22:11.000Z");
    expect(parseReceivedAt("어제")).toBeUndefined();
    expect(parseReceivedAt("")).toBeUndefined();
  });
});

describe("leadImport.buildImportRows", () => {
  const table = [
    ["이름", "연락처", "상담내용", "접수일시"],
    ["홍길동", "010-1234-5678", "정수기 문의", "2026-12-01 10:00"],
    ["", "p:+821099998888", "", ""],
    ["중복", "01012345678", "", ""],
    ["오류", "12-34", "", ""],
  ];

  it("builds rows, keeps sheet row numbers, flags bad phones and in-file duplicates", () => {
    const map = detectColumnMap(table[0] ?? []);
    const { rows, issues } = buildImportRows(table, map);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ rowNo: 2, name: "홍길동", phone: "01012345678", note: "정수기 문의", receivedAt: "2026-12-01T01:00:00.000Z" });
    expect(rows[1]).toMatchObject({ rowNo: 3, name: LEAD_IMPORT_NAME_FALLBACK, phone: "01099998888" });
    expect(rows[1]?.note).toBeUndefined();
    expect(issues).toEqual([
      { rowNo: 4, reason: "duplicate_in_file" },
      { rowNo: 5, reason: "invalid_phone" },
    ]);
  });

  it("returns every row as invalid when no phone column is chosen", () => {
    const { rows, issues } = buildImportRows(table, { name: 0 });
    expect(rows).toHaveLength(0);
    expect(issues).toHaveLength(4);
  });
});
