import { describe, expect, it, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { createLeadSurvey, getLeadSurvey, getCustomerPortal } from "./db/operationsSurveys.js";
import { LEAD_SURVEYS, CONSULTATIONS } from "../shared/collections.js";

const mockAdd = vi.fn();
const mockGet = vi.fn();
const mockLimit = vi.fn().mockReturnValue({ get: mockGet });
const mockWhere = vi.fn().mockReturnValue({
  limit: mockLimit,
  get: mockGet,
  where: vi.fn().mockReturnValue({ limit: mockLimit, get: mockGet }),
});

const mockCollection = vi.fn((_name: string) => ({
  add: mockAdd,
  where: mockWhere,
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => mockCollection(name),
  },
}));

vi.mock("./db/userNameLookup.js", () => ({
  lookupUserName: vi.fn().mockResolvedValue("담당자"),
}));

function makeMockDoc(id: string, data: any) {
  return {
    id,
    data: () => data,
    ref: { update: vi.fn() },
  };
}

describe("SEC1: Operations Surveys & Customer Token Expiry (30 days)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("신규 발급 설문 토큰에 expiresAt(30일)이 포함되어 저장된다", async () => {
    mockAdd.mockResolvedValue({ id: "doc-123" });
    const beforeMs = Date.now();
    const token = await createLeadSurvey("lead-999");

    expect(typeof token).toBe("string");
    expect(mockCollection).toHaveBeenCalledWith(LEAD_SURVEYS);
    expect(mockAdd).toHaveBeenCalledTimes(1);

    const savedPayload = mockAdd.mock.calls[0][0];
    expect(savedPayload.consultationId).toBe("lead-999");
    expect(savedPayload.accessToken).toBe(token);
    expect(savedPayload.expiresAt).toBeInstanceOf(Timestamp);

    const expiryMs = savedPayload.expiresAt.toDate().getTime();
    const expectedApproxMs = beforeMs + 30 * 24 * 60 * 60 * 1000;
    expect(Math.abs(expiryMs - expectedApproxMs)).toBeLessThan(5000);
  });

  it("31일 전 만료된 설문 토큰은 getLeadSurvey 조회 시 null을 반환한다", async () => {
    const expiredDate = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        makeMockDoc("s-expired", {
          consultationId: "lead-old",
          accessToken: "tok-expired",
          createdAt: Timestamp.fromDate(new Date(Date.now() - 32 * 24 * 60 * 60 * 1000)),
          expiresAt: Timestamp.fromDate(expiredDate),
        }),
      ],
    });

    const res = await getLeadSurvey("tok-expired");
    expect(res).toBeNull();
  });

  it("expiresAt이 없는 구 문서(하위 호환)는 getLeadSurvey 조회 시 정상 반환된다", async () => {
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        makeMockDoc("s-legacy", {
          consultationId: "lead-legacy",
          accessToken: "tok-legacy",
          createdAt: Timestamp.fromDate(new Date(Date.now() - 60 * 24 * 60 * 60 * 1000)),
        }),
      ],
    });

    const res = await getLeadSurvey("tok-legacy");
    expect(res).not.toBeNull();
    expect(res?.consultationId).toBe("lead-legacy");
  });

  it("31일 전 만료된 고객 확인 토큰은 getCustomerPortal 조회 시 null을 반환한다", async () => {
    const expiredDate = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        makeMockDoc("c-expired", {
          id: "c-expired",
          customerToken: "ct-expired",
          status: "new",
          portalExpiresAt: Timestamp.fromDate(expiredDate),
        }),
      ],
    });

    const res = await getCustomerPortal("ct-expired");
    expect(res).toBeNull();
  });

  it("portalExpiresAt이 없고 30일 이내 생성된 고객 확인 토큰은 getCustomerPortal 조회 시 정상 반환된다", async () => {
    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [
        makeMockDoc("c-legacy", {
          id: "c-legacy",
          customerToken: "ct-legacy",
          status: "new",
          createdAt: Timestamp.fromDate(new Date()),
        }),
      ],
    });
    // For ONBOARDING_PROGRESS
    mockGet.mockResolvedValueOnce({
      empty: true,
      docs: [],
    });

    const res = await getCustomerPortal("ct-legacy");
    expect(res).not.toBeNull();
    expect(res?.lead.id).toBe("c-legacy");
  });
});
