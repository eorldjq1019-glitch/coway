import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { encryptLeadField } from "../db/leadCrypto.js";

const mockListFeatureFlags = vi.fn();
const mockAssertLeadAccessById = vi.fn();
const mockGetSystemConfig = vi.fn();
const mockCreateAuditLog = vi.fn();

vi.mock("../db/featureFlags.js", () => ({
  listFeatureFlags: () => mockListFeatureFlags(),
  listFeatureFlagsWithState: async () => ({ flags: await mockListFeatureFlags(), state: "fresh" }),
}));

vi.mock("../leadAccessHelpers.js", () => ({
  assertLeadAccessById: (...args: any[]) => mockAssertLeadAccessById(...args),
}));

vi.mock("../db/admin.systemConfig.js", () => ({
  getSystemConfig: (...args: any[]) => mockGetSystemConfig(...args),
}));

vi.mock("../db/auditLogs.js", () => ({
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
}));

const jobsStore = new Map<string, any>();

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (collName: string) => {
      if (collName === "messageJobs") {
        return {
          doc: (docId: string) => ({
            id: docId,
            path: `messageJobs/${docId}`,
            get: async () => ({
              exists: jobsStore.has(docId),
              data: () => jobsStore.get(docId),
            }),
            update: async (upData: any) => {
              const curr = jobsStore.get(docId) || {};
              jobsStore.set(docId, { ...curr, ...upData });
            },
          }),
        };
      }
      if (collName === "appointments") {
        return {
          where: (field: string, op: string, val: any) => ({
            get: async () => ({
              empty: true,
              docs: [],
            }),
          }),
        };
      }
      return {};
    },
    runTransaction: async (cb: any) => {
      return cb({
        get: async (ref: any) => ref.get(),
        create: (ref: any, data: any) => {
          const docId = ref.id || (ref.path ? ref.path.split("/").pop() : "");
          if (jobsStore.has(docId)) {
            const err: any = new Error("Document already exists");
            err.code = 6;
            throw err;
          }
          jobsStore.set(docId, data);
        },
        update: (ref: any, data: any) => {
          const docId = ref.id || (ref.path ? ref.path.split("/").pop() : "");
          const curr = jobsStore.get(docId) || {};
          jobsStore.set(docId, { ...curr, ...data });
        },
      });
    },
  },
}));

import { sendLeadSms } from "./smsSendService.js";
import { smsSendRouter } from "../routers/smsSend.js";
import { TWO_YEARS_MS } from "./smsPolicy.js";

describe("smsSend Service & Router Logic (Strict Mocks)", () => {
  let fetchCount = 0;
  let mockFetch: typeof fetch;

  const validApiKey = "k_".concat("123456789");
  const validApiSecret = "s_".concat("987654321_abcdef");
  const validSenderPhone = "010-9999-8888";
  const validOptOutNumber = "080-123-4567";

  let uuidCounter = 1;
  const makeUuid = () =>
    `11111111-2222-4333-8444-${String(uuidCounter++).padStart(12, "0")}`;

  beforeEach(() => {
    vi.clearAllMocks();
    jobsStore.clear();
    fetchCount = 0;

    mockFetch = (async () => {
      fetchCount++;
      return {
        ok: true,
        json: async () => ({
          groupInfo: { groupId: "G123", count: { registeredFailed: 0 } },
          messageList: [{ messageId: "M_12345" }],
          failedMessageList: [],
        }),
      } as any;
    }) as typeof fetch;

    mockListFeatureFlags.mockResolvedValue([
      { key: "sms_send", isEnabled: true },
    ]);

    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "solapi_sms") {
        return {
          valueJson: {
            apiKey: validApiKey,
            apiSecret: validApiSecret,
            senderPhone: validSenderPhone,
            optOutNumber: validOptOutNumber,
          },
        };
      }
      if (key === "business_info") {
        return {
          valueJson: {
            companyName: "더좋은컴퍼니",
          },
        };
      }
      return null;
    });
  });

  const actor = { id: "agent1", name: "홍길동", role: "agent", branchId: "b1" };
  const validLead = {
    id: "lead100",
    name: encryptLeadField("김손님"),
    phone: encryptLeadField("010-1234-5678"),
    branchId: "b1",
    marketingConsentAt: new Date("2026-09-01T00:00:00Z"),
    marketingOptOutAt: null,
  };

  it("(a) Toggle off -> templates returns enabled:false & empty templates, preview and send throw FORBIDDEN", async () => {
    mockListFeatureFlags.mockResolvedValue([
      { key: "sms_send", isEnabled: false, disabledMessage: "문자 발송 개발 전" },
    ]);

    const caller = smsSendRouter.createCaller({ user: actor });

    const tmplRes = await caller.templates();
    expect(tmplRes.enabled).toBe(false);
    expect(tmplRes.templates).toEqual([]);
    expect(tmplRes.message).toBe("문자 발송 개발 전");

    await expect(
      caller.preview({
        consultationId: "lead100",
        templateKey: "consult_followup",
      })
    ).rejects.toThrow("문자 발송 개발 전");

    await expect(
      caller.send({
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: makeUuid(),
      })
    ).rejects.toThrow("문자 발송 개발 전");

    expect(fetchCount).toBe(0);
    expect(jobsStore.size).toBe(0);
  });

  it("(b) Ad template without marketing consent -> FORBIDDEN", async () => {
    const leadNoConsent = { ...validLead, marketingConsentAt: null };
    mockAssertLeadAccessById.mockResolvedValue(leadNoConsent);

    await expect(
      sendLeadSms(
        {
          consultationId: "lead100",
          templateKey: "promo_general",
          idempotencyKey: makeUuid(),
          actor,
        },
        { fetch: mockFetch }
      )
    ).rejects.toThrow("마케팅 동의가 없는 고객입니다.");

    expect(fetchCount).toBe(0);
    expect(jobsStore.size).toBe(0);
  });

  it("(c) Ad template at KST 22:00 -> FORBIDDEN", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    const nightTime = new Date("2026-10-11T13:00:00Z"); // KST 22:00

    await expect(
      sendLeadSms(
        {
          consultationId: "lead100",
          templateKey: "promo_general",
          idempotencyKey: makeUuid(),
          actor,
        },
        { fetch: mockFetch, now: () => nightTime }
      )
    ).rejects.toThrow("야간 시간대(21:00~08:00)에는 광고 문자를 발송할 수 없습니다.");

    expect(fetchCount).toBe(0);
    expect(jobsStore.size).toBe(0);
  });

  it("(d) Same idempotencyKey twice -> fetch 1 time, responses deepEqual", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    const key = makeUuid();

    const res1 = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: key,
        actor,
      },
      { fetch: mockFetch, now: () => new Date("2026-10-11T02:00:00Z") }
    );

    const res2 = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: key,
        actor,
      },
      { fetch: mockFetch, now: () => new Date("2026-10-11T02:01:00Z") }
    );

    expect(fetchCount).toBe(1);
    expect(res1).toEqual(res2);
  });

  it("(e) Vendor 500 error -> status failed, fetch 1 time, no retry", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    const failFetch = (async () => {
      fetchCount++;
      return {
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        json: async () => ({ statusCode: 500, statusMessage: "Server Error" }),
      } as any;
    }) as typeof fetch;

    const res = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: makeUuid(),
        actor,
      },
      { fetch: failFetch }
    );

    expect(fetchCount).toBe(1);
    expect(res.status).toBe("failed");
    expect(res.lastError).toBe("[500] Server Error");
  });

  it("(f) Saved document recipient & body start with enc:v1:", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    const key = makeUuid();

    await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: key,
        actor,
      },
      { fetch: mockFetch }
    );

    const savedDoc = jobsStore.get(`manual_${key}`);
    expect(savedDoc).toBeDefined();
    expect(savedDoc.recipient.startsWith("enc:v1:")).toBe(true);
    expect(savedDoc.body.startsWith("enc:v1:")).toBe(true);
  });

  it("(g) Info template body has no (광고), Ad template body has (광고)", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);

    const keyInfo = makeUuid();
    await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: keyInfo,
        actor,
      },
      { fetch: mockFetch, now: () => new Date("2026-10-11T02:00:00Z") }
    );
    const docInfo = jobsStore.get(`manual_${keyInfo}`);
    expect(docInfo.renderedBody).not.toContain("(광고)");

    const keyAd = makeUuid();
    await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "promo_general",
        idempotencyKey: keyAd,
        actor,
      },
      { fetch: mockFetch, now: () => new Date("2026-10-11T02:00:00Z") }
    );
    const docAd = jobsStore.get(`manual_${keyAd}`);
    expect(docAd.renderedBody).toContain("(광고)");
  });

  it("(h) Unconfigured settings -> PRECONDITION_FAILED", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "solapi_sms") return null;
      return null;
    });

    await expect(
      sendLeadSms(
        {
          consultationId: "lead100",
          templateKey: "consult_followup",
          idempotencyKey: makeUuid(),
          actor,
        },
        { fetch: mockFetch }
      )
    ).rejects.toThrow("문자 발송 설정이 완료되지 않았습니다.");

    expect(fetchCount).toBe(0);
    expect(jobsStore.size).toBe(0);
  });

  it("(i) Other branch lead -> assertLeadAccessById rejects", async () => {
    mockAssertLeadAccessById.mockRejectedValue(
      new TRPCError({ code: "FORBIDDEN", message: "다른 지점의 상담건에 접근할 수 없습니다." })
    );

    await expect(
      sendLeadSms(
        {
          consultationId: "lead999",
          templateKey: "consult_followup",
          idempotencyKey: makeUuid(),
          actor,
        },
        { fetch: mockFetch }
      )
    ).rejects.toThrow("다른 지점의 상담건에 접근할 수 없습니다.");

    expect(fetchCount).toBe(0);
    expect(jobsStore.size).toBe(0);
  });

  it("(j) Audit log afterJson has no full phone or body string", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    const origFetch = globalThis.fetch;
    globalThis.fetch = mockFetch;
    try {
      const caller = smsSendRouter.createCaller({ user: actor });
      await caller.send({
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: makeUuid(),
      });

      expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
      const callArg = mockCreateAuditLog.mock.calls[0][0];
      expect(callArg.action).toBe("sms.send");
      expect(callArg.afterJson).not.toContain("010-1234-5678");
      expect(callArg.afterJson).not.toContain("01012345678");
      expect(callArg.afterJson).not.toContain("안녕하세요");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("Add 1: 2xx response with registeredFailed 1 -> status failed", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    const failedFetch = (async () => {
      fetchCount++;
      return {
        ok: true,
        json: async () => ({
          groupInfo: { count: { registeredFailed: 1 } },
          failedMessageList: [{ statusCode: "FAIL", statusMessage: "발송오류" }],
        }),
      } as any;
    }) as typeof fetch;

    const res = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: makeUuid(),
        actor,
      },
      { fetch: failedFetch }
    );

    expect(res.status).toBe("failed");
    expect(res.lastError).toBe("[FAIL] 발송오류");
  });

  it("Add 2: Response missing fields -> status failed, no SUCCESS string", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    const emptyFetch = (async () => {
      fetchCount++;
      return { ok: true, json: async () => ({}) } as any;
    }) as typeof fetch;

    const res = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: makeUuid(),
        actor,
      },
      { fetch: emptyFetch }
    );

    expect(res.status).toBe("failed");
    expect(res.lastError).toContain("[UNEXPECTED_RESPONSE]");
  });

  it("Add 3: Recall sending job after 2 min -> status unknown, 0 extra fetch calls", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    const key = makeUuid();
    const jobId = `manual_${key}`;

    jobsStore.set(jobId, {
      consultationId: "lead100",
      status: "sending",
      createdAt: new Date("2026-10-11T02:00:00Z"),
    });

    const res = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: key,
        actor,
      },
      { fetch: mockFetch, now: () => new Date("2026-10-11T02:03:00Z") }
    );

    expect(fetchCount).toBe(0);
    expect(res.status).toBe("unknown");
    expect(res.lastError).toBe("발송 결과 확인 불가(2분 경과)");
  });

  it("Add 4: Same key with different consultationId -> BAD_REQUEST", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    const key = makeUuid();

    await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: key,
        actor,
      },
      { fetch: mockFetch }
    );

    await expect(
      sendLeadSms(
        {
          consultationId: "lead999_different",
          templateKey: "consult_followup",
          idempotencyKey: key,
          actor,
        },
        { fetch: mockFetch }
      )
    ).rejects.toThrow("동일 idempotencyKey에 다른 상담 ID");
  });

  it("Extra 1: Decryption error in name or phone -> PRECONDITION_FAILED, fetch 0", async () => {
    const corruptLead = {
      ...validLead,
      name: "[복호화 오류] corrupt",
      phone: "010-1234-5678",
    };
    mockAssertLeadAccessById.mockResolvedValue(corruptLead);

    await expect(
      sendLeadSms(
        {
          consultationId: "lead100",
          templateKey: "consult_followup",
          idempotencyKey: makeUuid(),
          actor,
        },
        { fetch: mockFetch }
      )
    ).rejects.toThrow("손님 연락처를 확인할 수 없습니다");

    expect(fetchCount).toBe(0);
    expect(jobsStore.size).toBe(0);
  });

  it("Extra 2: Exactly TWO_YEARS_MS elapsed -> consent_expired -> FORBIDDEN", async () => {
    const now = new Date("2026-10-11T02:00:00Z");
    const expiredConsentLead = {
      ...validLead,
      marketingConsentAt: new Date(now.getTime() - TWO_YEARS_MS),
    };
    mockAssertLeadAccessById.mockResolvedValue(expiredConsentLead);

    await expect(
      sendLeadSms(
        {
          consultationId: "lead100",
          templateKey: "promo_general",
          idempotencyKey: makeUuid(),
          actor,
        },
        { fetch: mockFetch, now: () => now }
      )
    ).rejects.toThrow("마케팅 동의가 2년 경과하여 만료되었습니다.");

    expect(fetchCount).toBe(0);
    expect(jobsStore.size).toBe(0);
  });

  it("provider aligo: fetch goes to apis.aligo.in 1 time, saved document provider is 'aligo', duplicate key fetch 0", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "sms_provider") {
        return { valueJson: { provider: "aligo" } };
      }
      if (key === "aligo_sms") {
        return {
          valueJson: {
            apiKey: "k_".concat("a".repeat(32)),
            userId: "aligo_user_test",
            senderPhone: "010-8888-7777",
            optOutNumber: "080-123-4567",
          },
        };
      }
      if (key === "business_info") {
        return { valueJson: { companyName: "더좋은컴퍼니" } };
      }
      return null;
    });

    let aligoFetchUrl = "";
    const aligoFetch = (async (url: any) => {
      fetchCount++;
      aligoFetchUrl = String(url);
      return {
        ok: true,
        json: async () => ({
          result_code: 1,
          message: "success",
          msg_id: 888123,
          success_cnt: 1,
          error_cnt: 0,
        }),
      } as any;
    }) as typeof fetch;

    const key = makeUuid();
    const res1 = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: key,
        actor,
      },
      { fetch: aligoFetch }
    );

    expect(fetchCount).toBe(1);
    expect(aligoFetchUrl).toContain("apis.aligo.in");
    expect(res1.status).toBe("sent");

    const savedDoc = jobsStore.get(`manual_${key}`);
    expect(savedDoc).toBeDefined();
    expect(savedDoc.provider).toBe("aligo");

    // Same key retry
    const res2 = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: key,
        actor,
      },
      { fetch: aligoFetch }
    );

    expect(fetchCount).toBe(1); // fetch not called again
    expect(res2.status).toBe("sent");
  });

  it("provider aligo with incomplete aligo_sms throws PRECONDITION_FAILED, fetch 0", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "sms_provider") {
        return { valueJson: { provider: "aligo" } };
      }
      if (key === "aligo_sms") {
        return {
          valueJson: {
            apiKey: "k_".concat("a".repeat(32)),
            // missing userId and senderPhone
          },
        };
      }
      return null;
    });

    await expect(
      sendLeadSms(
        {
          consultationId: "lead100",
          templateKey: "consult_followup",
          idempotencyKey: makeUuid(),
          actor,
        },
        { fetch: mockFetch }
      )
    ).rejects.toThrow("문자 발송 설정이 완료되지 않았습니다.");

    expect(fetchCount).toBe(0);
  });

  it("aligo testMode true sends testmode_yn=Y, stores testMode true, returns testMode true", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "sms_provider") {
        return { valueJson: { provider: "aligo" } };
      }
      if (key === "aligo_sms") {
        return {
          valueJson: {
            apiKey: "k_".concat("a".repeat(32)),
            userId: "aligo_user_test",
            senderPhone: "010-8888-7777",
            optOutNumber: "080-123-4567",
            testMode: true,
          },
        };
      }
      if (key === "business_info") {
        return { valueJson: { companyName: "더좋은컴퍼니" } };
      }
      return null;
    });

    let sentBody = "";
    const aligoFetch = (async (_url: any, options: any) => {
      sentBody = String(options?.body || "");
      return {
        ok: true,
        json: async () => ({
          result_code: 1,
          message: "success",
          msg_id: 888124,
          success_cnt: 1,
          error_cnt: 0,
        }),
      } as any;
    }) as typeof fetch;

    const key = makeUuid();
    const res = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: key,
        actor,
      },
      { fetch: aligoFetch }
    );

    expect(sentBody).toContain("testmode_yn=Y");
    expect(res.status).toBe("sent");
    expect(res.testMode).toBe(true);

    const savedDoc = jobsStore.get(`manual_${key}`);
    expect(savedDoc).toBeDefined();
    expect(savedDoc.testMode).toBe(true);

    // Idempotent retry returns testMode true
    const retryRes = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: key,
        actor,
      },
      { fetch: aligoFetch }
    );
    expect(retryRes.testMode).toBe(true);
  });

  it("aligo testMode false does not send testmode_yn in fetch body", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    mockGetSystemConfig.mockImplementation(async (key: string) => {
      if (key === "sms_provider") {
        return { valueJson: { provider: "aligo" } };
      }
      if (key === "aligo_sms") {
        return {
          valueJson: {
            apiKey: "k_".concat("a".repeat(32)),
            userId: "aligo_user_test",
            senderPhone: "010-8888-7777",
            optOutNumber: "080-123-4567",
            testMode: false,
          },
        };
      }
      if (key === "business_info") {
        return { valueJson: { companyName: "더좋은컴퍼니" } };
      }
      return null;
    });

    let sentBody = "";
    const aligoFetch = (async (_url: any, options: any) => {
      sentBody = String(options?.body || "");
      return {
        ok: true,
        json: async () => ({
          result_code: 1,
          message: "success",
          msg_id: 888125,
          success_cnt: 1,
          error_cnt: 0,
        }),
      } as any;
    }) as typeof fetch;

    const key = makeUuid();
    const res = await sendLeadSms(
      {
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: key,
        actor,
      },
      { fetch: aligoFetch }
    );

    expect(sentBody).not.toContain("testmode_yn");
    expect(res.status).toBe("sent");
    expect(res.testMode).toBe(false);

    const savedDoc = jobsStore.get(`manual_${key}`);
    expect(savedDoc.testMode).toBe(false);
  });
});
