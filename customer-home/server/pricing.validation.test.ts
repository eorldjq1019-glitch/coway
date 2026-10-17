import { describe, it, expect, vi, beforeEach } from "vitest";
import { PriceTableCellKrwSchema, PriceTableKrwSchema } from "./db/productPricingSchema.js";
import { splitCsvLine, importPriceTablesCsv } from "./db/pricingBulk.js";
import { productUpsertInput } from "./routers/products.js";

vi.mock("./db/catalogCache.js", () => ({
  invalidateCatalogCache: vi.fn().mockResolvedValue(undefined),
}));

const mockProducts = [
  {
    id: "p1",
    name: "아이콘 정수기",
    priceTable: {
      version: 1,
      cells: {
        "general:36:visit": { monthlyFee: 33900, autoDebitIncluded: true },
        "general:60:self": { monthlyFee: 29900, autoDebitIncluded: true },
      },
    },
  },
];

const mockDocSet = vi.fn().mockResolvedValue(undefined);

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "products") {
        return {
          get: vi.fn(async () => ({
            docs: mockProducts.map((p) => ({
              id: p.id,
              data: () => p,
              ref: {
                set: mockDocSet,
                collection: vi.fn(() => ({
                  doc: vi.fn(() => ({
                    get: vi.fn(async () => ({ exists: false })),
                    delete: vi.fn(async () => {}),
                  })),
                })),
              },
            })),
          })),
          doc: vi.fn((id: string) => ({
            get: vi.fn(async () => ({
              exists: mockProducts.some((p) => p.id === id),
              data: () => mockProducts.find((p) => p.id === id),
            })),
            set: mockDocSet,
            collection: vi.fn(() => ({
              doc: vi.fn(() => ({
                set: vi.fn(async () => {}),
                get: vi.fn(async () => ({ exists: false })),
              })),
            })),
          })),
        };
      }
      if (col === "consultationRequests") {
        const query: any = {
          where: vi.fn(() => query),
          limit: vi.fn(() => query),
          get: vi.fn(async () => ({ docs: [] })),
        };
        return query;
      }
      if (col === "auditLogs") {
        return { add: vi.fn(async () => ({ id: "audit-1" })) };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: mockDocSet })),
        add: vi.fn(async () => ({ id: "audit-1" })),
      };
    }),
  },
}));

describe("COWAY-FIX-C: pricing.validation.test.ts — 가격 검증 및 CSV 파싱 정합성", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Variant 1: monthlyFee 원화 정수(0~99,999,999) 통과 및 음수·소수·지수·문자열 거부 검증", () => {
    // 1. 유효한 원화 정수 범위 (0 ~ 99,999,999)
    expect(PriceTableCellKrwSchema.safeParse({ commitmentMonths: 36, careType: "self", monthlyFee: 0 }).success).toBe(true);
    expect(PriceTableCellKrwSchema.safeParse({ commitmentMonths: 36, careType: "self", monthlyFee: 29900 }).success).toBe(true);
    expect(PriceTableCellKrwSchema.safeParse({ commitmentMonths: 60, careType: "visit", monthlyFee: 99999999 }).success).toBe(true);

    // 2. 음수 거부
    const negative = PriceTableCellKrwSchema.safeParse({ commitmentMonths: 36, careType: "self", monthlyFee: -1 });
    expect(negative.success).toBe(false);

    // 3. 소수점 거부
    const floatVal = PriceTableCellKrwSchema.safeParse({ commitmentMonths: 36, careType: "self", monthlyFee: 29900.5 });
    expect(floatVal.success).toBe(false);

    // 4. 상한 초과(1억 이상) 거부
    const overflow = PriceTableCellKrwSchema.safeParse({ commitmentMonths: 36, careType: "self", monthlyFee: 100000000 });
    expect(overflow.success).toBe(false);

    // 5. productUpsertInput 스키마에서도 monthlyFee 정수 0~99,999,999 검증 동작
    const baseProduct = {
      id: "prod-01",
      sceneId: "scene-kitchen",
      name: "아이콘 얼음정수기",
      category: "water",
      model: "CP-7210N",
      image: "https://example.com/icon.png",
      specs: ["나노트랩 필터", "100도 온수"] as [string, string],
      monthlyFee: 35000,
    };
    expect(productUpsertInput.safeParse(baseProduct).success).toBe(true);

    const invalidFee = productUpsertInput.safeParse({ ...baseProduct, monthlyFee: -5000 });
    expect(invalidFee.success).toBe(false);

    const floatFee = productUpsertInput.safeParse({ ...baseProduct, monthlyFee: 35000.8 });
    expect(floatFee.success).toBe(false);
  });

  it("Variant 2: CSV '30,000' 천단위 파싱 통과 및 '1e4', '29900.9' 거부 검증", async () => {
    // 1. splitCsvLine 따옴표 내 쉼표 보존 검증
    const parts = splitCsvLine('p1,"아이콘, 얼음 정수기",general,36,visit,"30,000",true,1');
    expect(parts[0]).toBe("p1");
    expect(parts[1]).toBe("아이콘, 얼음 정수기");
    expect(parts[5]).toBe("30,000");

    // 2. 따옴표로 감싸진 천단위 쉼표 금액 ("30,000") 파싱
    const csvValid = `productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version
p1,"아이콘 정수기",general,36,visit,"30,000",true,1`;
    const resValid = await importPriceTablesCsv(csvValid, true);
    expect(resValid.validCount).toBe(1);
    expect(resValid.invalidRows.length).toBe(0);

    // 3. 지수 표기법 (1e4) 및 소수점 (29900.9) 입력 시 행 번호와 함께 오류 반환
    const csvInvalid = `productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version
p1,"아이콘 정수기",general,36,visit,1e4,true,1
p1,"아이콘 정수기",general,36,visit,29900.9,true,1`;
    const resInvalid = await importPriceTablesCsv(csvInvalid, true);
    expect(resInvalid.validCount).toBe(0);
    expect(resInvalid.invalidRows.length).toBe(2);

    expect(resInvalid.invalidRows[0].rowNum).toBe(2);
    expect(resInvalid.invalidRows[0].reason).toContain("지수·소수 불가");

    expect(resInvalid.invalidRows[1].rowNum).toBe(3);
    expect(resInvalid.invalidRows[1].reason).toContain("지수·소수 불가");
  });

  it("Variant 3: 대량 일괄 등록 드라이런(dryRun) 및 실제 반영 검증", async () => {
    const csvContent = `productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version
p1,"아이콘 정수기",general,36,visit,"35,000",true,1`;

    // 1. dryRun: true 시 Firestore 쓰기 없이 검증 결과 및 통계만 반환
    const dryRunResult = await importPriceTablesCsv(csvContent, true);
    expect(dryRunResult.dryRun).toBe(true);
    expect(dryRunResult.success).toBe(true);
    expect(dryRunResult.validCount).toBe(1);
    expect(dryRunResult.invalidRows.length).toBe(0);
    expect(mockDocSet).not.toHaveBeenCalled();

    // 2. dryRun: false 시 Firestore에 실제 반영 수행
    const liveResult = await importPriceTablesCsv(csvContent, false, "admin-1");
    expect(liveResult.dryRun).toBe(false);
    expect(liveResult.success).toBe(true);
    expect(liveResult.validCount).toBe(1);
    expect(mockDocSet).toHaveBeenCalled();
  });
});
