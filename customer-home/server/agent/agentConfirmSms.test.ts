import crypto from "crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { sendAgentConfirmSms } from "./agentConfirmSms.js";
import { handleAgentConsultationPost } from "../routers/agentIntake.js";

const mockDocs = new Map<string, any>(), mockAuditLogs: any[] = [], mockNotifications: any[] = [];
let mockFlagEnabled = true, mockSmsConfig: any = { ready: true, provider: "solapi" }, mockSendResult: any = { ok: true, messageId: "msg_mock_001" };
const mockSendCalls: any[] = [], rateGuardCounts = new Map<string, number>();
let mockSystemConfigBudget: any = null, mockExistingConsultation: any = null, mockIsDuplicate = false;

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => ({
      doc: (id: string) => ({
        get: async () => ({ exists: mockDocs.has(`${col}/${id}`), data: () => mockDocs.get(`${col}/${id}`) }),
        set: async (val: any, opts?: any) => {
          const k = `${col}/${id}`, prev = opts?.merge ? mockDocs.get(k) || {} : {};
          mockDocs.set(k, { ...prev, ...val });
        },
      }),
    }),
    runTransaction: async (cb: (tx: any) => Promise<any>) => cb({
      get: async (ref: any) => ref.get(),
      set: (ref: any, val: any, opts?: any) => ref.set(val, opts),
    }),
  },
}));

vi.mock("../db/featureFlags.js", () => ({
  listFeatureFlags: vi.fn(async () => [{ key: "agent_confirm_sms", isEnabled: mockFlagEnabled }]),
}));

vi.mock("../db/rateGuard.js", () => ({
  hashPhoneNumber: (p: string) => crypto.createHash("sha256").update(p).digest("hex").slice(0, 32),
  checkRateGuardLimit: vi.fn(async (key: string, max: number) => {
    const cur = rateGuardCounts.get(key) || 0;
    if (cur >= max) return { allowed: false };
    rateGuardCounts.set(key, cur + 1);
    return { allowed: true };
  }),
  rateGuard: {
    hashPhoneNumber: (p: string) => crypto.createHash("sha256").update(p).digest("hex").slice(0, 32),
    checkRateGuardLimit: vi.fn(async () => ({ allowed: true })),
  },
}));

vi.mock("../db/admin.systemConfig.js", () => ({
  getSystemConfig: vi.fn(async (k: string) =>
    k === "agent_sms_daily_budget" && mockSystemConfigBudget !== null ? { valueJson: mockSystemConfigBudget } : null
  ),
}));

vi.mock("../db/notifications.js", () => ({
  createNotification: vi.fn(async (p: any) => { mockNotifications.push(p); return "notif_id"; }),
}));

vi.mock("../db/auditLogs.js", () => ({
  createAuditLog: vi.fn(async (p: any) => { mockAuditLogs.push(p); }),
}));

vi.mock("../sms/smsProvider.js", () => ({
  loadSmsProviderConfig: vi.fn(async () => mockSmsConfig),
  sendViaProvider: vi.fn(async (cfg: any, params: any) => { mockSendCalls.push({ cfg, params }); return mockSendResult; }),
}));

vi.mock("../routers/consultations.js", () => ({
  createConsultationCore: vi.fn(async () => ({
    id: "consultation_new_123", isDuplicate: mockIsDuplicate, confirmationToken: "raw_token_xyz_999",
  })),
}));

vi.mock("../db.js", () => ({ getConsultationRequestById: vi.fn(async () => mockExistingConsultation) }));
vi.mock("../db/agentIntake.js", () => ({ recordAgentIntakeReceived: vi.fn(async () => {}), isTokenFailBlocked: vi.fn(async () => false) }));

describe("agentConfirmSms Test Suite (AGT1b)", () => {
  beforeEach(() => {
    mockDocs.clear(); mockAuditLogs.length = 0; mockNotifications.length = 0; mockSendCalls.length = 0;
    rateGuardCounts.clear(); mockFlagEnabled = true; mockSmsConfig = { ready: true, provider: "solapi" };
    mockSendResult = { ok: true, messageId: "msg_mock_001" }; mockSystemConfigBudget = null;
    mockExistingConsultation = null; mockIsDuplicate = false;
  });

  it("1. 플래그 켜짐 + 새 접수 -> 문자 1회 발송 (번호 정확, 링크 포함, 에이전트 이름/제품 미포함)", async () => {
    const res = await sendAgentConfirmSms({ consultationId: "c_1", phone: "010-1234-5678", rawToken: "token_abc_123" });
    expect(res.status).toBe("sent");
    expect(mockSendCalls).toHaveLength(1);
    expect(mockSendCalls[0].params.to).toBe("010-1234-5678");
    const text = mockSendCalls[0].params.text;
    expect(text).toContain("/confirm/token_abc_123");
    expect(text).not.toContain("홍길동");
    expect(text).not.toContain("아이콘 정수기");
    const updated = mockDocs.get("consultationRequests/c_1");
    expect(updated?.confirmSmsStatus).toBe("sent");
    expect(updated?.confirmSmsMessageId).toBe("msg_mock_001");
  });

  it("2. 멱등 재요청 & 중복 접수 시 문자 0회", async () => {
    const fakeRes = () => {
      let code = 200, data: any = null;
      return { status: (c: number) => { code = c; return { json: (d: any) => { data = d; } }; }, getCode: () => code, getData: () => data };
    };
    mockExistingConsultation = { id: "c_existing" };
    const r1 = fakeRes();
    await handleAgentConsultationPost({ ip: "127.0.0.1", headers: {}, body: { name: "테스터", phone: "010-1234-5678", productInterest: ["정수기"], consentAsserted: true, agent: { name: "bot" }, idempotencyKey: "11111111-1111-4111-8111-111111111111" } } as any, r1 as any);
    expect(mockSendCalls).toHaveLength(0);

    mockExistingConsultation = null;
    mockIsDuplicate = true;
    const r2 = fakeRes();
    await handleAgentConsultationPost({ ip: "127.0.0.1", headers: {}, body: { name: "테스터", phone: "010-1234-5678", productInterest: ["정수기"], consentAsserted: true, agent: { name: "bot" }, idempotencyKey: "22222222-2222-4222-8222-222222222222" } } as any, r2 as any);
    expect(mockSendCalls).toHaveLength(0);
  });

  it("3. 플래그 꺼짐 (기본) -> 0회, held, flag_off", async () => {
    mockFlagEnabled = false;
    const res = await sendAgentConfirmSms({ consultationId: "c_2", phone: "010-1111-2222", rawToken: "t_1" });
    expect(res.status).toBe("held");
    expect(res.reason).toBe("flag_off");
    expect(mockSendCalls).toHaveLength(0);
  });

  it("4. 같은 번호 4번째 -> 0회, phone_limit", async () => {
    for (let i = 0; i < 3; i++) {
      const ok = await sendAgentConfirmSms({ consultationId: `c_${i}`, phone: "010-9999-8888", rawToken: `t_${i}` });
      expect(ok.status).toBe("sent");
    }
    const res4 = await sendAgentConfirmSms({ consultationId: "c_4", phone: "010-9999-8888", rawToken: "t_4" });
    expect(res4.status).toBe("held");
    expect(res4.reason).toBe("phone_limit");
    expect(mockSendCalls).toHaveLength(3);
  });

  it("5. 예산 2로 두고 3번째 -> 0회, site_budget, 대표 알림 1회 (4번째 추가 알림 없음)", async () => {
    mockSystemConfigBudget = 2;
    const res1 = await sendAgentConfirmSms({ consultationId: "c_b1", phone: "010-0001-0001", rawToken: "tb1" });
    const res2 = await sendAgentConfirmSms({ consultationId: "c_b2", phone: "010-0002-0002", rawToken: "tb2" });
    expect(res1.status).toBe("sent");
    expect(res2.status).toBe("sent");
    expect(mockNotifications).toHaveLength(0);

    const res3 = await sendAgentConfirmSms({ consultationId: "c_b3", phone: "010-0003-0003", rawToken: "tb3" });
    expect(res3.status).toBe("held");
    expect(res3.reason).toBe("site_budget");
    expect(mockNotifications).toHaveLength(1);
    expect(mockNotifications[0].targetRoles).toEqual(["president", "super_admin"]);

    const res4 = await sendAgentConfirmSms({ consultationId: "c_b4", phone: "010-0004-0004", rawToken: "tb4" });
    expect(res4.status).toBe("held");
    expect(res4.reason).toBe("site_budget");
    expect(mockNotifications).toHaveLength(1);
  });

  it("6. 공급자 ok: false -> failed 기록 및 예외 없이 반환", async () => {
    mockSendResult = { ok: false, error: "carrier_network_error" };
    const res = await sendAgentConfirmSms({ consultationId: "c_fail", phone: "010-5555-6666", rawToken: "tf" });
    expect(res.status).toBe("failed");
    expect(res.reason).toBe("carrier_network_error");
    const updated = mockDocs.get("consultationRequests/c_fail");
    expect(updated?.confirmSmsStatus).toBe("failed");
  });

  it("7. cfg.ready false -> held provider_not_ready", async () => {
    mockSmsConfig = { ready: false, provider: "solapi" };
    const res = await sendAgentConfirmSms({ consultationId: "c_nr", phone: "010-7777-8888", rawToken: "tnr" });
    expect(res.status).toBe("held");
    expect(res.reason).toBe("provider_not_ready");
    expect(mockSendCalls).toHaveLength(0);
  });

  it("8. 감사 afterJson 에 번호·토큰 원문 없음", async () => {
    await sendAgentConfirmSms({ consultationId: "c_audit", phone: "010-1234-5678", rawToken: "secret_token_123" });
    expect(mockAuditLogs.length).toBeGreaterThan(0);
    for (const log of mockAuditLogs) {
      const jsonStr = JSON.stringify(log.afterJson);
      expect(jsonStr).not.toContain("010-1234-5678");
      expect(jsonStr).not.toContain("01012345678");
      expect(jsonStr).not.toContain("secret_token_123");
      expect(log.afterJson.phoneHash).toBeDefined();
      expect(log.afterJson.bodyHash).toBeDefined();
    }
  });
});
