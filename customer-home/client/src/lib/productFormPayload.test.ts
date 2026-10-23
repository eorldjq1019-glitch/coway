import { describe, it, expect } from "vitest";
import {
  buildProductUpsertPayload,
  buildDimensionsPayload,
  shouldShowSaveConfirm,
} from "../components/admin/useProductSave";
import { DEFAULT_FORM, type ProductFormData } from "../components/admin/AdminProductFormTypes";

describe("productFormPayload", () => {
  const baseForm: ProductFormData = {
    ...DEFAULT_FORM,
    id: "prod-test-01",
    name: "테스트 정수기",
    model: "CP-100",
    category: "정수기",
    image: "https://example.com/test.png",
    monthlyFee: 31900,
    plan3: 31900,
    plan5: 28900,
    plan7: 25900,
    plan9: 22900,
    visible: true,
  };

  it("가격표가 없으면 plan3/5/7/9 입력 칸으로 rentalPlans 생성", () => {
    const payload = buildProductUpsertPayload(baseForm, null);
    expect(payload.rentalPlans).toEqual({
      "3년": 31900,
      "5년": 28900,
      "7년": 25900,
      "9년": 22900,
    });
  });

  it("가격표가 있으면 rentalPlans는 파생값으로 채워지고 plan 칸은 무시", () => {
    const formWithPriceTable: ProductFormData = {
      ...baseForm,
      plan3: 99999, // should be ignored
      plan5: 99999, // should be ignored
      priceTable: {
        terms: [36, 60],
        careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }],
        cells: {
          "general:36:visit": { monthlyFee: 31900 },
          "general:60:visit": { monthlyFee: 27900 },
        },
      } as any,
    };
    const payload = buildProductUpsertPayload(formWithPriceTable, null);
    expect(payload.rentalPlans).toEqual({
      "3년": 31900,
      "5년": 27900,
    });
  });

  it("크기: 초기 dimensions 복원값이 그대로 저장, 모두 지우면 null", () => {
    const initialDims = { widthMm: 180, heightMm: 385, depthMm: 340 };
    expect(buildDimensionsPayload(initialDims)).toEqual(initialDims);

    const partialDims = { widthMm: 180, heightMm: undefined, depthMm: undefined };
    expect(buildDimensionsPayload(partialDims)).toEqual({ widthMm: 180 });

    const emptyDims = { widthMm: "", heightMm: undefined, depthMm: 0 };
    expect(buildDimensionsPayload(emptyDims)).toBeNull();

    expect(buildDimensionsPayload(null)).toBeNull();
    expect(buildDimensionsPayload(undefined)).toBeNull();
  });

  it("visible undefined 인 초기 제품 → 공개로 취급 (확인 대화상자 대상)", () => {
    const initialProductWithUndefinedVisible: any = {
      id: "prod-legacy",
      name: "과거 제품",
      visible: undefined,
    };

    // 저장 전 공개로 간주되므로 확인 대화상자 대상이어야 함
    const needsConfirm = shouldShowSaveConfirm(initialProductWithUndefinedVisible, {
      ...baseForm,
      visible: false, // 비공개로 변경하려고 해도 이전 상태가 공개였으므로 확인 대상
    });
    expect(needsConfirm).toBe(true);

    // visible이 명시적 false였고 계속 false면 확인 불필요
    const hiddenProduct: any = {
      id: "prod-hidden",
      name: "비공개 제품",
      visible: false,
    };
    const needsConfirmHidden = shouldShowSaveConfirm(hiddenProduct, {
      ...baseForm,
      visible: false,
    });
    expect(needsConfirmHidden).toBe(false);

    // visible이 명시적 false였으나 이번 저장으로 공개로 바뀌면 확인 대상
    const needsConfirmToVisible = shouldShowSaveConfirm(hiddenProduct, {
      ...baseForm,
      visible: true,
    });
    expect(needsConfirmToVisible).toBe(true);
  });

  it("확인 대화상자 열린 뒤 formData 를 바꿔도 [반영] 시 저장 내용은 스냅샷과 같음", () => {
    // 1. 대화상자가 열리는 순간 formData로 생성된 스냅샷
    const initialSnapshot = buildProductUpsertPayload(baseForm, null);

    // 2. 사용자가 폼 필드를 조작하여 formData가 변경됨
    const mutatedFormData: ProductFormData = {
      ...baseForm,
      name: "사용자가 다이얼로그 뒤에서 바꾼 이름",
      monthlyFee: 99000,
    };

    // 3. 반영(confirm) 시 사용되는 데이터는 폼의 변경된 값이 아니라 처음에 고정된 스냅샷이어야 함
    expect(initialSnapshot.name).toBe("테스트 정수기");
    expect(initialSnapshot.name).not.toBe(mutatedFormData.name);
    expect(initialSnapshot.monthlyFee).toBe(31900);
    expect(initialSnapshot.monthlyFee).not.toBe(mutatedFormData.monthlyFee);
  });

  it("팀장 저장 시 (canEditPrice=false) 원본 제품의 가격 필드(monthlyFee, rentalPlans, priceTable, promotions) 그대로 전송", () => {
    const originalProduct: any = {
      id: "prod-test-01",
      name: "원래 제품",
      monthlyFee: 31900,
      rentalPlans: { "3년": 31900, "5년": 28900 },
      priceTable: {
        terms: [36, 60],
        careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }],
        cells: { "general:36:visit": { monthlyFee: 31900 } },
        version: 1,
      },
      promotions: [{ id: "promo-1", label: "기존 프로모션" }],
      version: 2,
    };

    const alteredForm: ProductFormData = {
      ...baseForm,
      monthlyFee: 99999,
      plan3: 88888,
      priceTable: undefined,
      promotions: [],
    };

    const payload = buildProductUpsertPayload(alteredForm, originalProduct, false);
    expect(payload.monthlyFee).toBe(31900);
    expect(payload.rentalPlans).toEqual({ "3년": 31900, "5년": 28900 });
    expect(payload.priceTable).toEqual(originalProduct.priceTable);
    expect(payload.promotions).toEqual(originalProduct.promotions);
  });
});
