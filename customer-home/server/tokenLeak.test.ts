import { describe, it, expect, vi, beforeEach } from "vitest";

// Mocks for DB / external services
const mockFirestoreAdd = vi.fn().mockResolvedValue({ id: "mock-doc-id" });
const mockDocSet = vi.fn().mockResolvedValue(undefined);
const mockDocGet = vi.fn().mockResolvedValue({ exists: false, data: () => ({}) });
const mockDocUpdate = vi.fn().mockResolvedValue(undefined);

const mockDocRef = {
  set: mockDocSet,
  get: mockDocGet,
  update: mockDocUpdate,
};

const mockCollection = vi.fn().mockReturnValue({
  add: mockFirestoreAdd,
  doc: vi.fn().mockReturnValue(mockDocRef),
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => mockCollection(name),
  },
}));


const mockCreateAuditLog = vi.fn().mockResolvedValue(undefined);
vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
  };
});

const mockSaveAnalyticsBatch = vi.fn().mockResolvedValue({ count: 1, storage: "firestore" });
vi.mock("./db/analyticsEvents.js", () => ({
  saveAnalyticsBatch: (...args: any[]) => mockSaveAnalyticsBatch(...args),
}));

vi.mock("./db/partnerSettings.js", () => ({
  savePartnerCommission: vi.fn(),
  listReferralCodes: vi.fn().mockResolvedValue([]),
}));

vi.mock("./db/branchAuth.js", () => ({
  resolvePartnerBranchId: vi.fn().mockResolvedValue("branch-gangnam"),
  assertLeadAccessById: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/partnerReferrals.js", () => ({
  approveConsultationAsPartner: vi.fn().mockResolvedValue({
    approved: true,
    referralCode: "PARTNER-100",
    partnerName: "홍길동",
  }),
  recordPortalToken: vi.fn().mockResolvedValue(undefined),
  generatePartnerPortalToken: vi.fn().mockReturnValue(["jwt-portal", "token-xyz"].join("-")),
}));

vi.mock("./db/collections.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    consultationDoc: vi.fn().mockReturnValue({
      id: "lead-consult-001",
      get: vi.fn().mockResolvedValue({
        id: "lead-consult-001",
        exists: true,
        data: () => ({ branchId: "branch-gangnam", status: "new" }),
      }),
      set: vi.fn().mockResolvedValue(undefined),
    }),
  };
});

import { saveClientError } from "./db/clientErrors.js";
import { saveCspReport } from "./db/cspReports.js";
import { jsonErrorHandler } from "./_core/errorHandler.js";
import { partnerAdminRouter } from "./routers/partnerAdmin.js";
import { handleTrackRequest } from "./_core/track.js";
import * as monitoringModule from "./_core/monitoring.js";
import { captureServerError } from "./_core/monitoring.js";

describe("server/tokenLeak.test.ts — FX-A 토큰 유출 방지 5대 지점 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) clientErrors 저장 url에 원 토큰 문자열이 없어야 한다", async () => {
    const rawToken = ["raw-lead-token", "secret-111"].join("-");
    const testUrl = `https://coway.com/my-consultation/${rawToken}?token=query-secret-222`;

    await saveClientError({
      message: "Render crashed",
      url: testUrl,
      userAgent: "Mozilla/5.0",
      ipHash: "hash123",
    });

    expect(mockDocSet).toHaveBeenCalled();
    const savedData = mockDocSet.mock.calls[0][0];
    expect(savedData.url).not.toContain(rawToken);
    expect(savedData.url).not.toContain("query-secret-222");
    expect(savedData.url).toContain("/my-consultation/:token?token=:token");
  });

  it("(b) saveCspReport 저장 report의 document-uri에 원 토큰이 없어야 한다", async () => {
    const rawToken = ["raw-partner-token", "secret-333"].join("-");
    const rawDocUri = `https://coway.com/en/partner/p/${rawToken}?customer=cust-secret-444`;

    await saveCspReport({
      report: {
        "document-uri": rawDocUri,
        "violated-directive": "script-src",
      },
    });

    expect(mockFirestoreAdd).toHaveBeenCalled();
    const savedDoc = mockFirestoreAdd.mock.calls[0][0];
    expect(savedDoc.report["document-uri"]).not.toContain(rawToken);
    expect(savedDoc.report["document-uri"]).not.toContain("cust-secret-444");
    expect(savedDoc.report["document-uri"]).toBe(
      "https://coway.com/en/partner/p/:token?customer=:token"
    );
  });

  it("(c) errorHandler가 captureServerError에 넘긴 path에 원 토큰이 없어야 한다", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const spyCapture = vi.spyOn(monitoringModule, "captureServerError");
    const rawToken = ["raw-agent", "conf-555"].join("-");
    const req = {
      originalUrl: `/api/agent/confirm/${rawToken}?token=query-token-666`,
    };
    const res = {
      headersSent: false,
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };
    const next = vi.fn();

    jsonErrorHandler(new Error("Database crash"), req, res, next);

    expect(spyCapture).toHaveBeenCalledTimes(1);
    const passedContext = spyCapture.mock.calls[0][1];
    expect(passedContext.path).not.toContain(rawToken);
    expect(passedContext.path).not.toContain("query-token-666");
    expect(passedContext.path).toBe("/api/agent/confirm/:token?token=:token");
    consoleErrorSpy.mockRestore();
    spyCapture.mockRestore();
  });

  it("(d) 파트너 승인 감사로그 afterJson에 portalToken·portalUrl·smsText 키 없음, jti 있음", async () => {
    const caller = partnerAdminRouter.createCaller({
      user: {
        openId: "mgr-admin-1",
        email: "mgr@coway.test",
        role: "manager",
        branchId: "branch-gangnam",
      },
      branchScope: { kind: "all" },
    } as any);

    await caller.approvePartner({ consultationId: "lead-consult-001" });

    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
    const auditArg = mockCreateAuditLog.mock.calls[0][0];
    expect(auditArg.action).toBe("partner.approve");
    const afterJson = auditArg.afterJson;

    // portalToken, portalUrl, smsText 키가 없어야 함
    expect(afterJson).not.toHaveProperty("portalToken");
    expect(afterJson).not.toHaveProperty("portalUrl");
    expect(afterJson).not.toHaveProperty("smsText");

    // jti 및 approved, referralCode 키는 보존되어야 함
    expect(afterJson).toHaveProperty("jti");
    expect(typeof afterJson.jti).toBe("string");
    expect(afterJson.approved).toBe(true);
    expect(afterJson.referralCode).toBe("PARTNER-100");
  });

  it("(e) track 서버가 저장한 name에 원 토큰이 없어야 한다", async () => {
    const rawToken = ["raw-plan", "token-777"].join("-");
    const req = {
      body: {
        app: "customer",
        sid: "sid-test-888",
        events: [
          {
            type: "page_view",
            name: `/plan/${rawToken}`,
            ts: Date.now(),
          },
        ],
      },
      headers: { "user-agent": "test-agent" },
      ip: "127.0.0.1",
      socket: { remoteAddress: "127.0.0.1" },
    } as any;

    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as any;

    await handleTrackRequest(req, res);

    expect(mockSaveAnalyticsBatch).toHaveBeenCalledTimes(1);
    const batchArg = mockSaveAnalyticsBatch.mock.calls[0][0];
    const savedEvent = batchArg.events[0];
    expect(savedEvent.name).not.toContain(rawToken);
    expect(savedEvent.name).toBe("/plan/:token");
  });

  it("(f) 실제 captureServerError 호출 시 Firestore 저장 인자와 console.error에 원 토큰·전화번호가 없어야 한다", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const rawToken = ["raw-server", "err-tok-888"].join("-");
    const rawPhone = "010-8765-4321";
    const crashUrl = `https://coway.com/plan/${rawToken}?token=query-tok-777&phone=${rawPhone}`;

    const err = new Error(`Server failure at ${crashUrl}`);
    err.stack = `Error: Server failure\n    at Object.<anonymous> (${crashUrl})\n    at phone:${rawPhone}`;

    const nestedContext = {
      stage: "order.checkout",
      nested: {
        targetUrl: `/my-consultation/${rawToken}`,
        phone: rawPhone,
        deeper: {
          confirmUrl: `/confirm/${rawToken}`,
        },
      },
    };

    await captureServerError(err, nestedContext);

    expect(consoleErrorSpy).toHaveBeenCalled();
    for (const callArgs of consoleErrorSpy.mock.calls) {
      const line = callArgs.map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a))).join(" ");
      expect(line).not.toContain(rawToken);
      expect(line).not.toContain("query-tok-777");
      expect(line).not.toContain(rawPhone);
      expect(line).toContain("order.checkout");
    }

    expect(mockDocSet).toHaveBeenCalled();
    const lastSaved = mockDocSet.mock.calls[mockDocSet.mock.calls.length - 1][0];

    expect(lastSaved.message).not.toContain(rawToken);
    expect(lastSaved.message).not.toContain("query-tok-777");
    expect(lastSaved.message).not.toContain(rawPhone);
    expect(lastSaved.message).toContain("/plan/:token?token=:token");
    expect(lastSaved.message).toContain("010-****-4321");

    expect(lastSaved.stack).not.toContain(rawToken);
    expect(lastSaved.stack).not.toContain("query-tok-777");
    expect(lastSaved.stack).not.toContain(rawPhone);

    const savedCtxStr = JSON.stringify(lastSaved.context);
    expect(savedCtxStr).not.toContain(rawToken);
    expect(savedCtxStr).not.toContain(rawPhone);
    expect(savedCtxStr).toContain("/my-consultation/:token");
    expect(savedCtxStr).toContain("/confirm/:token");
    expect(savedCtxStr).toContain("010-****-4321");

    consoleErrorSpy.mockRestore();
  });
});
