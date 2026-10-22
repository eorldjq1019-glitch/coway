import crypto from "crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { sendAgentConfirmSms } from "./agentConfirmSms.js";
import { handleAgentConsultationPost } from "../routers/agentIntake.js";
import { ymdKst } from "../../shared/kst.js";

const mockDocs = new Map<string, any>(), mockAuditLogs: any[] = [], mockNotifications: any[] = [];
let mockFlagEnabled = true, mockSmsConfig: any = { ready: true, provider: "solapi" }, mockSendResult: any = { ok: true, messageId: "msg_mock_001" };
const mockSendCalls: any[] = [], rateGuardCounts = new Map<string, number>(), mockCapturedErrors: any[] = [];
let mockSystemConfigBudget: any = null, mockSystemConfigHourlyMax: any = null, mockExistingConsultation: any = null, mockIsDuplicate = false;

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => ({
      doc: (id: string) => ({
        get: async () => ({ exists: mockDocs.has(`${col}/${id}`), data: () => mockDocs.get(`${col}/${id}`) }),
        set: async (val: any, opts?: any) => { mockDocs.set(`${col}/${id}`, { ...(opts?.merge ? mockDocs.get(`${col}/${id}`) : {}), ...val }); },
      }),
    }),
    runTransaction: async (cb: (tx: any) => Promise<any>) => cb({ get: async (r: any) => r.get(), set: (r: any, v: any, o?: any) => r.set(v, o) }),
  },
}));
vi.mock("../_core/monitoring.js", () => ({ captureServerError: vi.fn(async (err: any, ctx?: any) => { mockCapturedErrors.push({ err, ctx }); }) }));
vi.mock("../db/featureFlags.js", () => ({
  listFeatureFlags: vi.fn(async () => [{ key: "agent_confirm_sms", isEnabled: mockFlagEnabled }]),
  listFeatureFlagsWithState: vi.fn(async () => ({ flags: [{ key: "agent_confirm_sms", isEnabled: mockFlagEnabled }], state: "fresh" as const })),
}));
vi.mock("../db/rateGuard.js", () => ({
  hashPhoneNumber: (p: string) => crypto.createHash("sha256").update(p).digest("hex").slice(0, 32),
  checkRateGuardLimit: vi.fn(async (key: string, max: number) => {
    const cur = rateGuardCounts.get(key) || 0;
    if (cur >= max) return { allowed: false };
    rateGuardCounts.set(key, cur + 1);
    return { allowed: true };
  }),
  rateGuard: { hashPhoneNumber: (p: string) => crypto.createHash("sha256").update(p).digest("hex").slice(0, 32), checkRateGuardLimit: vi.fn(async () => ({ allowed: true })) },
}));
vi.mock("../db/admin.systemConfig.js", () => ({
  getSystemConfig: vi.fn(async (k: string) => (k === "agent_sms_daily_budget" && mockSystemConfigBudget !== null ? { valueJson: mockSystemConfigBudget } : k === "agent_sms_hourly_max" && mockSystemConfigHourlyMax !== null ? { valueJson: mockSystemConfigHourlyMax } : null)),
}));
vi.mock("../db/notifications.js", () => ({ createNotification: vi.fn(async (p: any) => { mockNotifications.push(p); return "notif_id"; }) }));
vi.mock("../db/auditLogs.js", () => ({ createAuditLog: vi.fn(async (p: any) => { mockAuditLogs.push(p); }) }));
vi.mock("../sms/smsProvider.js", () => ({
  loadSmsProviderConfig: vi.fn(async () => mockSmsConfig),
  sendViaProvider: vi.fn(async (cfg: any, params: any) => { mockSendCalls.push({ cfg, params }); return mockSendResult; }),
}));
vi.mock("../routers/consultations.js", () => ({
  createConsultationCore: vi.fn(async () => ({ id: "consultation_new_123", isDuplicate: mockIsDuplicate, confirmationToken: "raw_token_xyz_999" })),
}));
vi.mock("../db.js", () => ({ getConsultationRequestById: vi.fn(async () => mockExistingConsultation) }));
vi.mock("../db/agentIntake.js", () => ({ recordAgentIntakeReceived: vi.fn(async () => {}), isTokenFailBlocked: vi.fn(async () => false) }));

describe("agentConfirmSms Test Suite (AGT1b)", () => {
  beforeEach(() => {
    mockDocs.clear(); mockAuditLogs.length = 0; mockNotifications.length = 0; mockSendCalls.length = 0;
    rateGuardCounts.clear(); mockCapturedErrors.length = 0; mockFlagEnabled = true;
    mockSmsConfig = { ready: true, provider: "solapi" }; mockSendResult = { ok: true, messageId: "msg_mock_001" };
    mockSystemConfigBudget = null; mockSystemConfigHourlyMax = null; mockExistingConsultation = null; mockIsDuplicate = false;
  });

  it("1. 플래그 켜짐 + 새 접수 -> 문자 1회 발송 (번호 정확, 링크 포함, 에이전트 이름/제품 미포함)", async () => {
    const res = await sendAgentConfirmSms({ consultationId: "c_1", phone: "010-1234-5678", rawToken: "token_abc_123" });
    expect(res.status).toBe("sent"); expect(mockSendCalls).toHaveLength(1);
    expect(mockSendCalls[0].params.to).toBe("010-1234-5678");
    const text = mockSendCalls[0].params.text;
    expect(text).toContain("/confirm/token_abc_123");
    expect(text).not.toContain("홍길동"); expect(text).not.toContain("아이콘 정수기");
    const updated = mockDocs.get("consultationRequests/c_1");
    expect(updated?.confirmSmsStatus).toBe("sent"); expect(updated?.confirmSmsMessageId).toBe("msg_mock_001");
  });

  it("2. 멱등 재요청 & 중복 접수 시 문자 0회", async () => {
    const fakeRes = () => ({ status: () => ({ json: () => {} }) });
    mockExistingConsultation = { id: "c_existing" };
    await handleAgentConsultationPost({ ip: "127.0.0.1", headers: {}, body: { name: "테스터", phone: "010-1234-5678", productInterest: ["정수기"], consentAsserted: true, agent: { name: "bot" }, idempotencyKey: "11111111-1111-4111-8111-111111111111" } } as any, fakeRes() as any);
    expect(mockSendCalls).toHaveLength(0);
    mockExistingConsultation = null; mockIsDuplicate = true;
    await handleAgentConsultationPost({ ip: "127.0.0.1", headers: {}, body: { name: "테스터", phone: "010-1234-5678", productInterest: ["정수기"], consentAsserted: true, agent: { name: "bot" }, idempotencyKey: "22222222-2222-4222-8222-222222222222" } } as any, fakeRes() as any);
    expect(mockSendCalls).toHaveLength(0);
  });

  it("3. 플래그 꺼짐 (기본) -> 0회, held, flag_off", async () => {
    mockFlagEnabled = false;
    const res = await sendAgentConfirmSms({ consultationId: "c_2", phone: "010-1111-2222", rawToken: "t_1" });
    expect(res.status).toBe("held"); expect(res.reason).toBe("flag_off");
    expect(mockSendCalls).toHaveLength(0);
  });

  it("4. 같은 번호 4번째 -> 0회, phone_limit", async () => {
    for (let i = 0; i < 3; i++) {
      expect((await sendAgentConfirmSms({ consultationId: `c_${i}`, phone: "010-9999-8888", rawToken: `t_${i}` })).status).toBe("sent");
    }
    const res4 = await sendAgentConfirmSms({ consultationId: "c_4", phone: "010-9999-8888", rawToken: "t_4" });
    expect(res4.status).toBe("held"); expect(res4.reason).toBe("phone_limit");
    expect(mockSendCalls).toHaveLength(3);
  });

  it("5. 예산 2로 두고 3번째 -> 0회, site_budget, 대표 알림 1회 (4번째 추가 알림 없음)", async () => {
    mockSystemConfigBudget = 2;
    expect((await sendAgentConfirmSms({ consultationId: "c_b1", phone: "010-0001-0001", rawToken: "tb1" })).status).toBe("sent");
    expect((await sendAgentConfirmSms({ consultationId: "c_b2", phone: "010-0002-0002", rawToken: "tb2" })).status).toBe("sent");
    expect(mockNotifications).toHaveLength(0);

    const res3 = await sendAgentConfirmSms({ consultationId: "c_b3", phone: "010-0003-0003", rawToken: "tb3" });
    expect(res3.status).toBe("held"); expect(res3.reason).toBe("site_budget");
    expect(mockNotifications).toHaveLength(1); expect(mockNotifications[0].targetRoles).toEqual(["president", "super_admin"]);

    const res4 = await sendAgentConfirmSms({ consultationId: "c_b4", phone: "010-0004-0004", rawToken: "tb4" });
    expect(res4.status).toBe("held"); expect(res4.reason).toBe("site_budget");
    expect(mockNotifications).toHaveLength(1);
  });

  it("6. 공급자 ok: false -> failed, provider_error, errorCode 및 원문 비노출", async () => {
    mockSendResult = { ok: false, error: "carrier_network_error" };
    const res = await sendAgentConfirmSms({ consultationId: "c_fail", phone: "010-5555-6666", rawToken: "tf" });
    expect(res.status).toBe("failed"); expect(res.reason).toBe("provider_error");
    expect(res.errorCode).toBe("carrier_network_error");
    const updated = mockDocs.get("consultationRequests/c_fail");
    expect(updated?.confirmSmsStatus).toBe("failed");
    expect(updated?.confirmSmsReason).toBe("provider_error");
    expect(updated?.confirmSmsErrorCode).toBe("carrier_network_error");
  });

  it("7. cfg.ready false -> held provider_not_ready 및 번호·사이트 한도 소모 0", async () => {
    mockSmsConfig = { ready: false, provider: "solapi" };
    const phone = "010-7777-8888";
    const res = await sendAgentConfirmSms({ consultationId: "c_nr", phone, rawToken: "tnr" });
    expect(res.status).toBe("held"); expect(res.reason).toBe("provider_not_ready");
    expect(mockSendCalls).toHaveLength(0);
    const pHash = crypto.createHash("sha256").update(phone).digest("hex").slice(0, 32);
    expect(rateGuardCounts.get(`agentsms:phone:${pHash}`)).toBeUndefined();

    // 정상 상태 전환 시 3회 정상 발송 가능한지 확인 (이전 실패로 번호 한도 소모 없음)
    mockSmsConfig = { ready: true, provider: "solapi" };
    for (let i = 0; i < 3; i++) {
      expect((await sendAgentConfirmSms({ consultationId: `c_nr_ok_${i}`, phone, rawToken: `t_${i}` })).status).toBe("sent");
    }
  });

  it("8. 공급자가 번호·링크가 든 error 문자열을 돌려줘도 문서·감사에 그 문자열 없음", async () => {
    mockSendResult = { ok: false, error: "send failed to 010-1234-5678 at https://coway.kr/bad" };
    const res = await sendAgentConfirmSms({ consultationId: "c_leak", phone: "010-1234-5678", rawToken: "secret_token_123" });
    expect(res.status).toBe("failed"); expect(res.reason).toBe("provider_error");
    expect(res.errorCode).toBeUndefined();

    const doc = mockDocs.get("consultationRequests/c_leak");
    expect(doc?.confirmSmsReason).toBe("provider_error"); expect(doc?.confirmSmsErrorCode).toBeUndefined();
    const docStr = JSON.stringify(doc);
    expect(docStr).not.toContain("010-1234-5678"); expect(docStr).not.toContain("https://coway.kr");

    expect(mockAuditLogs.length).toBeGreaterThan(0);
    for (const log of mockAuditLogs) {
      const jsonStr = JSON.stringify(log.afterJson);
      expect(jsonStr).not.toContain("010-1234-5678");
      expect(jsonStr).not.toContain("https://coway.kr");
      expect(jsonStr).not.toContain("secret_token_123");
    }
  });

  it("9. 알림 생성이 throw 해도 held·site_budget 정상 반환 + captureServerError 1회", async () => {
    mockSystemConfigBudget = 1;
    await sendAgentConfirmSms({ consultationId: "c_b1", phone: "010-0001-0001", rawToken: "tb1" });

    const notifModule = await import("../db/notifications.js");
    vi.mocked(notifModule.createNotification).mockRejectedValueOnce(new Error("notification failure"));

    const res = await sendAgentConfirmSms({ consultationId: "c_b2", phone: "010-0002-0002", rawToken: "tb2" });
    expect(res.status).toBe("held"); expect(res.reason).toBe("site_budget");
    expect(mockCapturedErrors.some((e) => e.ctx?.stage === "agentConfirmSms.budgetAlert")).toBe(true);
  });

  it("10. 시간 상한 2로 두고 3번째 -> surge·알림 1회, 잠금 중 다음 접수 -> surge_locked·번호한도미소모, 30분 후 재발송", async () => {
    mockSystemConfigHourlyMax = 2;
    expect((await sendAgentConfirmSms({ consultationId: "c_s1", phone: "010-1111-0001", rawToken: "ts1" })).status).toBe("sent");
    expect((await sendAgentConfirmSms({ consultationId: "c_s2", phone: "010-1111-0002", rawToken: "ts2" })).status).toBe("sent");
    expect(mockNotifications).toHaveLength(0);

    const r3 = await sendAgentConfirmSms({ consultationId: "c_s3", phone: "010-1111-0003", rawToken: "ts3" });
    expect(r3.status).toBe("held"); expect(r3.reason).toBe("surge");
    expect(mockSendCalls).toHaveLength(2); expect(mockNotifications).toHaveLength(1);
    expect(mockNotifications[0].title).toContain("에이전트 확인 문자 급증");

    const r4 = await sendAgentConfirmSms({ consultationId: "c_s4", phone: "010-1111-0004", rawToken: "ts4" });
    expect(r4.status).toBe("held"); expect(r4.reason).toBe("surge_locked");
    expect(mockSendCalls).toHaveLength(2); expect(mockNotifications).toHaveLength(1);
    const p4Hash = crypto.createHash("sha256").update("010-1111-0004").digest("hex").slice(0, 32);
    expect(rateGuardCounts.get(`agentsms:phone:${p4Hash}`)).toBeUndefined();

    const surgeDoc = mockDocs.get("agentSmsBudget/_surge");
    if (surgeDoc) surgeDoc.surgeLockedUntil = new Date(Date.now() - 1000);
    const todayDoc = mockDocs.get(`agentSmsBudget/${ymdKst()}`);
    if (todayDoc) todayDoc.surgeLockedUntil = new Date(Date.now() - 1000);
    rateGuardCounts.delete("agentsms:site:hour");

    expect((await sendAgentConfirmSms({ consultationId: "c_s5", phone: "010-1111-0005", rawToken: "ts5" })).status).toBe("sent");
    expect(mockSendCalls).toHaveLength(3);
  });

  it("11. 정상 발송 감사 afterJson 에 번호(하이픈 유무)·토큰 원문 없음, 해시 있음", async () => {
    const res = await sendAgentConfirmSms({ consultationId: "c_audit", phone: "010-1234-5678", rawToken: "secret_token_123" });
    expect(res.status).toBe("sent");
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

  it("12. 23:50 KST 에 잠금 -> 00:05 KST(다음 날)에도 surge_locked·0통, 00:21 이후 발송 재개", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-10-18T23:50:00+09:00"));
      mockSystemConfigHourlyMax = 1;
      expect((await sendAgentConfirmSms({ consultationId: "c_m1", phone: "010-2222-0001", rawToken: "tm1" })).status).toBe("sent");
      expect(mockSendCalls).toHaveLength(1);

      const rSurge = await sendAgentConfirmSms({ consultationId: "c_m2", phone: "010-2222-0002", rawToken: "tm2" });
      expect(rSurge.status).toBe("held");
      expect(rSurge.reason).toBe("surge");
      expect(mockSendCalls).toHaveLength(1);

      vi.setSystemTime(new Date("2026-10-19T00:05:00+09:00"));
      expect(ymdKst()).toBe("2026-10-19");
      const rLocked = await sendAgentConfirmSms({ consultationId: "c_m3", phone: "010-2222-0003", rawToken: "tm3" });
      expect(rLocked.status).toBe("held");
      expect(rLocked.reason).toBe("surge_locked");
      expect(mockSendCalls).toHaveLength(1);

      vi.setSystemTime(new Date("2026-10-19T00:21:00+09:00"));
      rateGuardCounts.delete("agentsms:site:hour");
      const rResumed = await sendAgentConfirmSms({ consultationId: "c_m4", phone: "010-2222-0004", rawToken: "tm4" });
      expect(rResumed.status).toBe("sent");
      expect(mockSendCalls).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("13. 공급자 error '01012345678' -> 문서·감사에 그 문자열 없음·errorCode 없음, error 'AUTH_FAILED' -> errorCode 저장", async () => {
    mockSendResult = { ok: false, error: "01012345678" };
    const res1 = await sendAgentConfirmSms({ consultationId: "c_num_err", phone: "010-8888-0001", rawToken: "t_ne" });
    expect(res1.status).toBe("failed");
    expect(res1.reason).toBe("provider_error");
    expect(res1.errorCode).toBeUndefined();

    const doc1 = mockDocs.get("consultationRequests/c_num_err");
    expect(doc1?.confirmSmsReason).toBe("provider_error");
    expect(doc1?.confirmSmsErrorCode).toBeUndefined();
    expect(JSON.stringify(doc1)).not.toContain("01012345678");

    const audit1 = mockAuditLogs.find((l) => l.entityId === "c_num_err");
    expect(audit1).toBeDefined();
    expect(audit1.afterJson.errorCode).toBeUndefined();
    expect(JSON.stringify(audit1.afterJson)).not.toContain("01012345678");

    mockSendResult = { ok: false, error: "AUTH_FAILED" };
    const res2 = await sendAgentConfirmSms({ consultationId: "c_auth_err", phone: "010-8888-0002", rawToken: "t_ae" });
    expect(res2.status).toBe("failed");
    expect(res2.reason).toBe("provider_error");
    expect(res2.errorCode).toBe("AUTH_FAILED");

    const doc2 = mockDocs.get("consultationRequests/c_auth_err");
    expect(doc2?.confirmSmsReason).toBe("provider_error");
    expect(doc2?.confirmSmsErrorCode).toBe("AUTH_FAILED");

    const audit2 = mockAuditLogs.find((l) => l.entityId === "c_auth_err");
    expect(audit2).toBeDefined();
    expect(audit2.afterJson.errorCode).toBe("AUTH_FAILED");
  });
});
