import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  verifyAgentProduct,
  formatTermForPlan,
  prepareIntakePlanAndSnapshot,
  PRODUCT_INTEREST_DEPRECATION_DEADLINE,
} from "./agentIntakeProduct.js";
import { handleAgentConsultationPost } from "../routers/agentIntake.js";
import { DEFAULT_PRICING_RULES, type PriceTable } from "../../shared/pricing.js";
import * as catalogLoadMod from "../db/catalogLoad.js";
import * as pricingRulesReadMod from "../db/pricingRulesRead.js";
import { rateGuard } from "../db/rateGuard.js";
import { firestore } from "../_core/firestore.js";

const sampleTable: PriceTable = {
  terms: [36, 60],
  careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }],
  cells: {
    "general:36:visit": { monthlyFee: 31900 },
    "general:60:visit": { monthlyFee: 26900 },
  },
  autoDebitIncluded: true,
  version: 1,
};

const mockProducts = [
  {
    id: "prod_icon_water",
    name: "아이콘 정수기2",
    model: "CHP-7211N",
    category: "정수기",
    visible: true,
    priceTable: sampleTable,
  },
  {
    id: "prod_hidden",
    name: "비공개 제품",
    model: "HIDDEN-01",
    category: "정수기",
    visible: false,
    priceTable: sampleTable,
  },
];

const mockRateKeys: string[] = [];
let capturedCoreInput: any = null;
let capturedMetadataSet: any = null;
let writeCalls = 0;

vi.mock("./agentConfirmSms.js", () => ({
  sendAgentConfirmSms: vi.fn().mockResolvedValue({ status: "held", reason: "flag_off" }),
}));

vi.mock("../db.js", () => ({
  createConsultationRequest: vi.fn().mockResolvedValue("consultation-mock-123"),
  getConsultationRequestById: vi.fn().mockResolvedValue(null),
  createConsultationActivity: vi.fn().mockResolvedValue("act-123"),
  autoAssignLead: vi.fn().mockResolvedValue({ assignedTo: "agent-1" }),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue("notif-1"),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
}));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn().mockImplementation((col: string) => ({
      doc: vi.fn().mockImplementation((docId: string) => ({
        get: vi.fn().mockResolvedValue({ exists: false }),
        set: vi.fn().mockImplementation(async (data: any) => {
          writeCalls++;
          if (col === "consultationRequests") capturedMetadataSet = data;
        }),
        update: vi.fn().mockImplementation(async () => { writeCalls++; }),
      })),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
      add: vi.fn().mockImplementation(async (data: any) => {
        writeCalls++;
        return { id: "mock-audit-id" };
      }),
    })),
  },
}));

vi.mock("../db/autoAssign.js", () => ({
  autoAssignLead: vi.fn().mockResolvedValue({ assignedTo: "agent-1" }),
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false, docId: "lead-id" }),
  createConsultationAtomic: vi.fn().mockImplementation(async (input: any) => {
    capturedCoreInput = input;
    return {
      id: input?.idempotencyKey || "consultation-mock-123",
      isDuplicate: false,
      portalToken: "pt-token",
      portalExpiresAt: new Date(Date.now() + 86400000),
      confirmationToken: "ct-token",
    };
  }),
}));

vi.mock("../_core/monitoring.js", () => ({ captureServerError: vi.fn() }));

vi.mock("../db/rateGuard.js", () => ({
  rateGuard: {
    hashPhoneNumber: (p: string) => `hash_${p.replace(/\D/g, "")}`,
    checkRateGuardLimit: vi.fn().mockImplementation(async (key: string) => {
      mockRateKeys.push(key);
      return { allowed: true };
    }),
    checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
  },
}));

function mockReq(body: any, ip: string = "127.0.0.1") {
  const req: any = { body, ip, headers: {} };
  let statusCode = 200, jsonResult: any = null;
  const res: any = {
    status: (c: number) => { statusCode = c; return res; },
    json: (d: any) => { jsonResult = d; return res; },
  };
  return { req, res, getStatus: () => statusCode, getJson: () => jsonResult };
}

describe("agentIntakeProduct 및 접수 견적 스냅샷 검증", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockRateKeys.length = 0;
    capturedCoreInput = null;
    capturedMetadataSet = null;
    writeCalls = 0;
    vi.spyOn(catalogLoadMod, "getPublishedProducts").mockResolvedValue(mockProducts as any);
    vi.spyOn(pricingRulesReadMod, "getPublicPricingRules").mockResolvedValue(DEFAULT_PRICING_RULES);
  });

  it("formatTermForPlan: 36/60/72개월을 '3년', '5년', '6년'으로 변환", () => {
    expect(formatTermForPlan(36)).toBe("3년");
    expect(formatTermForPlan(60)).toBe("5년");
    expect(formatTermForPlan(72)).toBe("6년");
    expect(formatTermForPlan(84)).toBe("7년");
    expect(formatTermForPlan(108)).toBe("9년");
  });

  it("유예 마감일 상수 존재 확인", () => {
    expect(PRODUCT_INTEREST_DEPRECATION_DEADLINE).toBe("2026-11-20");
  });

  it("verifyAgentProduct: 정상 조합 성공, 미공개 404, 미지원 조합 400", async () => {
    const okRes = await verifyAgentProduct({ productId: "prod_icon_water", termMonths: 36, careType: "visit" });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.quote.monthlyFee).toBe(31900);
      expect(okRes.product.id).toBe("prod_icon_water");
    }

    const notFoundRes = await verifyAgentProduct({ productId: "non_existent", termMonths: 36, careType: "visit" });
    expect(notFoundRes.ok).toBe(false);
    if (!notFoundRes.ok) expect(notFoundRes.error).toBe("product_not_found");

    const hiddenRes = await verifyAgentProduct({ productId: "prod_hidden", termMonths: 36, careType: "visit" });
    expect(hiddenRes.ok).toBe(false);
    if (!hiddenRes.ok) expect(hiddenRes.error).toBe("product_not_found");

    const unsuppRes = await verifyAgentProduct({ productId: "prod_icon_water", termMonths: 36, careType: "self" });
    expect(unsuppRes.ok).toBe(false);
    if (!unsuppRes.ok) expect(unsuppRes.error).toBe("unsupported_term_or_care");
  });

  const basePayload = {
    name: "홍길동",
    phone: "010-1234-5678",
    consentAsserted: true,
    agent: { name: "TestAgent", version: "1.0.0" },
    idempotencyKey: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  };

  it("1. 정상 product: 스냅샷 금액 = quoteForAgent 결과, productCheck=verified, 관리자 형식 약정", async () => {
    const payload = {
      ...basePayload,
      product: { productId: "prod_icon_water", termMonths: 36, careType: "visit" },
    };
    const { req, res, getStatus, getJson } = mockReq(payload);
    await handleAgentConsultationPost(req, res);

    expect(getStatus()).toBe(200);
    expect(getJson().status).toBe("pending_confirmation");

    // planJson 확인: 서버 재계산 금액(31900), term '3년'
    expect(capturedCoreInput).not.toBeNull();
    expect(capturedCoreInput.planJson.monthlyTotal).toBe(31900);
    expect(capturedCoreInput.planJson.term).toBe("3년");
    expect(capturedCoreInput.planJson.productIds).toEqual(["prod_icon_water"]);
    expect(capturedCoreInput.productCheck).toBe("verified");

    // agentQuote 스냅샷 확인
    expect(capturedCoreInput.agentQuote).toMatchObject({
      productId: "prod_icon_water",
      productName: "아이콘 정수기2",
      termMonths: 36,
      careType: "visit",
      monthlyFee: 31900,
      totalRental: 31900 * 36,
      priceVersion: 1,
    });
    expect(capturedMetadataSet?.productCheck).toBe("verified");
    expect(capturedMetadataSet?.agentQuote?.monthlyFee).toBe(31900);
  });

  it("2. 에이전트가 보낸 금액 필드는 strict 스키마에 의해 400 거부", async () => {
    // product 내부 임의 금액 필드
    const payload1 = {
      ...basePayload,
      product: { productId: "prod_icon_water", termMonths: 36, careType: "visit", monthlyFee: 1000 },
    };
    const r1 = mockReq(payload1);
    await handleAgentConsultationPost(r1.req, r1.res);
    expect(r1.getStatus()).toBe(400);

    // 최상위 임의 금액 필드
    const payload2 = {
      ...basePayload,
      product: { productId: "prod_icon_water", termMonths: 36, careType: "visit" },
      monthlyTotal: 5000,
    };
    const r2 = mockReq(payload2);
    await handleAgentConsultationPost(r2.req, r2.res);
    expect(r2.getStatus()).toBe(400);
  });

  it("3. 숨김 제품 → 404 product_not_found, 레이트가드 호출 0, 쓰기 0", async () => {
    const payload = {
      ...basePayload,
      product: { productId: "prod_hidden", termMonths: 36, careType: "visit" },
    };
    const { req, res, getStatus, getJson } = mockReq(payload);
    await handleAgentConsultationPost(req, res);

    expect(getStatus()).toBe(404);
    expect(getJson().error).toBe("product_not_found");
    expect(mockRateKeys).toHaveLength(0);
    expect(writeCalls).toBe(0);
  });

  it("4. 없는 조합 → 400 unsupported_term_or_care, 레이트가드 호출 0, 쓰기 0", async () => {
    const payload = {
      ...basePayload,
      product: { productId: "prod_icon_water", termMonths: 36, careType: "self" },
    };
    const { req, res, getStatus, getJson } = mockReq(payload);
    await handleAgentConsultationPost(req, res);

    expect(getStatus()).toBe(400);
    expect(getJson().error).toBe("unsupported_term_or_care");
    expect(mockRateKeys).toHaveLength(0);
    expect(writeCalls).toBe(0);
  });

  it("5. product 없이 productInterest만 전달: unverified, planJson에 '5년' 및 0원 고정 부재", async () => {
    const payload = {
      ...basePayload,
      productInterest: ["아이콘 정수기2"],
    };
    const { req, res, getStatus, getJson } = mockReq(payload);
    await handleAgentConsultationPost(req, res);

    expect(getStatus()).toBe(200);
    expect(capturedCoreInput).not.toBeNull();
    expect(capturedCoreInput.productCheck).toBe("unverified");
    expect(capturedCoreInput.planJson.term).not.toBe("5년");
    expect(capturedCoreInput.planJson.term).toBe("미정");
    expect(capturedCoreInput.planJson.monthlyTotal).toBeUndefined();
    expect(capturedMetadataSet?.productCheck).toBe("unverified");
    expect(capturedMetadataSet?.agentQuote).toBeUndefined();
  });

  it("6. product와 productInterest 둘 다 없음 → 400 에러", async () => {
    const payload = { ...basePayload };
    const { req, res, getStatus } = mockReq(payload);
    await handleAgentConsultationPost(req, res);
    expect(getStatus()).toBe(400);
  });
});
