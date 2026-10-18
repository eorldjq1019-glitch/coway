import crypto from "crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  confirmAgentConsultation,
  getAgentConsultationByToken,
  recordAgentIntakeReceived,
  recordAgentIntakeConfirmed,
  expireUnconfirmedAgentIntakes,
} from "./db/agentIntake.js";
import { handleAgentConfirmPost, handleAgentConfirmGet } from "./routers/agentIntake.js";
import { firestore } from "./_core/firestore.js";
import { hashLeadToken } from "../shared/tokenHash.js";
import { sealLeadToken } from "./db/leadTokenSeal.js";

const mockDocs: Record<string, any> = {};
const mockAuditLogs: any[] = [];
const mockRateGuard: Record<string, any> = {};
const mockConfirmEffects: Record<string, any> = {};
const mockLegalDocs: Record<string, any> = {
  privacy_policy: { version: 1, effectiveDate: "2020-01-01", contentMd: "개인정보 처리방침 테스트 내용" },
  terms_of_service: { version: 1, effectiveDate: "2020-01-01", contentMd: "이용약관 테스트 내용" },
};
let confirmTestTxSimulateMode: "throw_unavailable_once" | "throw_unavailable_exhausted" | null = null;
let confirmTestTxSimulateCount = 0;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const pendingWrites: Array<() => Promise<void> | void> = [];
        const tx = {
          get: async (ref: any) => ref.get(),
          set: (ref: any, val: any, opts?: any) => {
            pendingWrites.push(() => ref.set(val, opts));
          },
          update: (ref: any, val: any) => {
            pendingWrites.push(() => ref.update(val));
          },
          create: (ref: any, val: any) => {
            pendingWrites.push(async () => {
              if (typeof ref.create === "function") await ref.create(val);
              else {
                const snap = await ref.get();
                if (snap?.exists) { const err: any = new Error("Document already exists: " + ref.id); err.code = 6; throw err; }
                await ref.set(val);
              }
            });
          },
        };
        try {
          const result = await cb(tx);
          for (const op of pendingWrites) await op();
          if (confirmTestTxSimulateMode === "throw_unavailable_once" && confirmTestTxSimulateCount === 0) {
            confirmTestTxSimulateCount++;
            const err: any = new Error("UNAVAILABLE");
            err.code = 14; err.status = "UNAVAILABLE";
            throw err;
          }
          if (confirmTestTxSimulateMode === "throw_unavailable_exhausted") {
            const err: any = new Error("UNAVAILABLE (exhausted)");
            err.code = 14; err.status = "UNAVAILABLE";
            throw err;
          }
          return result;
        } catch (err: any) {
          if ((err?.code === 14 || err?.status === "UNAVAILABLE") && confirmTestTxSimulateMode === "throw_unavailable_once" && attempt < 4) {
            continue;
          }
          throw err;
        }
      }
    }),
    collection: (col: string) => {
      if (col === "agentConfirmEffects") {
        return {
          doc: (id: string) => ({
            id,
            get: vi.fn().mockImplementation(async () => {
              const d = mockConfirmEffects[id];
              return { exists: !!d, id, data: () => d };
            }),
            set: vi.fn().mockImplementation(async (d: any) => { mockConfirmEffects[id] = d; }),
            create: vi.fn().mockImplementation(async (d: any) => {
              if (mockConfirmEffects[id]) { const err: any = new Error("Document already exists: " + id); err.code = 6; throw err; }
              mockConfirmEffects[id] = d;
            }),
            update: vi.fn().mockImplementation(async (p: any) => { if (mockConfirmEffects[id]) Object.assign(mockConfirmEffects[id], p); }),
          }),
        };
      }
      if (col === "auditLogs") {
        return { add: vi.fn().mockImplementation(async (d: any) => { mockAuditLogs.push(d); return { id: `audit_${mockAuditLogs.length}` }; }) };
      }
      if (col === "rate_guard") {
        return {
          doc: (key: string) => ({
            get: vi.fn().mockImplementation(async () => { const d = mockRateGuard[key]; return { exists: !!d, data: () => d }; }),
            set: vi.fn().mockImplementation(async (d: any) => { mockRateGuard[key] = d; }),
          }),
        };
      }
      if (col === "legal_docs") {
        return {
          doc: (id: string) => ({
            id,
            get: vi.fn().mockImplementation(async () => {
              const d = mockLegalDocs[id];
              return { exists: !!d, id, data: () => d };
            }),
            set: vi.fn().mockImplementation(async (d: any) => { mockLegalDocs[id] = d; }),
            collection: () => ({
              orderBy: () => ({
                limit: () => ({
                  get: vi.fn().mockResolvedValue({ docs: [] }),
                }),
              }),
            }),
          }),
        };
      }
      if (col === "consultationRequests") {
        return {
          doc: (id: string) => ({
            get: vi.fn().mockImplementation(async () => { const d = mockDocs[id]; return { exists: !!d, id, data: () => d }; }),
            update: vi.fn().mockImplementation(async (p: any) => { if (mockDocs[id]) Object.assign(mockDocs[id], p); }),
          }),
          where: (field: string, _op: string, val: any) => ({
            where: () => ({
              limit: () => ({
                get: vi.fn().mockImplementation(async () => {
                  const matched = Object.entries(mockDocs)
                    .filter(([_, d]) => d.source === "agent" && d.status === "agent_pending_confirmation")
                    .map(([k, v]) => ({ id: k, ref: { update: (p: any) => Object.assign(v, p) }, data: () => v }));
                  return { empty: matched.length === 0, docs: matched };
                }),
              }),
            }),
            limit: () => ({
              get: vi.fn().mockImplementation(async () => {
                const matched = Object.entries(mockDocs).filter(([_, v]) => {
                  if (field === "confirmationTokenHash") {
                    return v.confirmationTokenHash && v.confirmationTokenHash === val;
                  }
                  return v[field] === val;
                }).map(([k, v]) => ({ id: k, ref: { update: (p: any) => Object.assign(v, p) }, data: () => v }));
                return { empty: matched.length === 0, docs: matched };
              }),
            }),
          }),
        };
      }
      return { doc: vi.fn(), where: vi.fn(), get: vi.fn(), add: vi.fn() };
    },
    batch: () => ({ update: (ref: any, patch: any) => ref.update(patch), commit: vi.fn().mockResolvedValue(undefined) }),
  },
}));

function mockReqRes(body: any = {}, params: any = {}, ip: string = "127.0.0.1") {
  let status = 200, json: any = null;
  const res: any = { status: (c: number) => { status = c; return res; }, json: (d: any) => { json = d; return res; } };
  return { req: { body, params, ip, headers: {} }, res, getStatus: () => status, getJson: () => json };
}

describe("Agent Intake Confirmation Security & Lifecycle (FIX5-A / HOTFIX4)", () => {
  beforeEach(() => {
    for (const k of Object.keys(mockDocs)) delete mockDocs[k];
    for (const k of Object.keys(mockRateGuard)) delete mockRateGuard[k];
    for (const k of Object.keys(mockConfirmEffects)) delete mockConfirmEffects[k];
    mockAuditLogs.length = 0;
    confirmTestTxSimulateMode = null;
    confirmTestTxSimulateCount = 0;
  });

  it("(a) 응답 id로 confirm 시 404, confirmationToken으로 confirm 시 200 confirmed", async () => {
    mockDocs["lead-uuid-101"] = {
      id: "lead-uuid-101",
      confirmationToken: sealLeadToken("secret_tok_101"),
      confirmationTokenHash: hashLeadToken("secret_tok_101"),
      status: "agent_pending_confirmation",
      source: "agent",
      phone: "010-9876-5432",
    };
    const attack = mockReqRes({ token: "lead-uuid-101", privacyAgreed: true, termsAgreed: true }, {}, "1.1.1.1");
    await handleAgentConfirmPost(attack.req, attack.res);
    expect(attack.getStatus()).toBe(404);

    const normal = mockReqRes({ token: "secret_tok_101", privacyAgreed: true, termsAgreed: true }, {}, "1.1.1.2");
    await handleAgentConfirmPost(normal.req, normal.res);
    expect(normal.getStatus()).toBe(200);
    expect(normal.getJson().status).toBe("confirmed");
  });

  it("(b) 웹 리드(source: web) 토큰으로 confirm 시 409 거부", async () => {
    mockDocs["lead-web-01"] = {
      id: "lead-web-01",
      confirmationToken: sealLeadToken("web_tok_01"),
      confirmationTokenHash: hashLeadToken("web_tok_01"),
      status: "new",
      source: "web",
    };
    const call = mockReqRes({ token: "web_tok_01", privacyAgreed: true, termsAgreed: true });
    await handleAgentConfirmPost(call.req, call.res);
    expect(call.getStatus()).toBe(409);
  });

  it("(c) 73시간 경과 접수 confirm 시 410 반환 및 status expired 전환", async () => {
    mockDocs["lead-stale-01"] = {
      id: "lead-stale-01",
      confirmationToken: sealLeadToken("stale_tok_01"),
      confirmationTokenHash: hashLeadToken("stale_tok_01"),
      status: "agent_pending_confirmation",
      source: "agent",
      createdAt: new Date(Date.now() - 73 * 3600_000),
    };
    const call = mockReqRes({ token: "stale_tok_01", privacyAgreed: true, termsAgreed: true });
    await handleAgentConfirmPost(call.req, call.res);
    expect(call.getStatus()).toBe(410);
    expect(mockDocs["lead-stale-01"].status).toBe("expired");
  });

  it("(d) confirm 2회 연속 호출 시 토큰 소거로 2회째 404 반환", async () => {
    mockDocs["lead-once-01"] = {
      id: "lead-once-01",
      confirmationToken: sealLeadToken("once_tok_01"),
      confirmationTokenHash: hashLeadToken("once_tok_01"),
      status: "agent_pending_confirmation",
      source: "agent",
    };
    const first = mockReqRes({ token: "once_tok_01", privacyAgreed: true, termsAgreed: true }, {}, "10.0.0.1");
    await handleAgentConfirmPost(first.req, first.res);
    expect(first.getStatus()).toBe(200);

    const second = mockReqRes({ token: "once_tok_01", privacyAgreed: true, termsAgreed: true }, {}, "10.0.0.2");
    await handleAgentConfirmPost(second.req, second.res);
    expect(second.getStatus()).toBe(404);
  });

  it("(e) GET /api/agent/confirm/:token 응답 JSON에 원문 phone 0건", async () => {
    const rawPhone = "010-9876-5432";
    mockDocs["lead-mask-01"] = {
      id: "lead-mask-01",
      name: "홍길동",
      phone: rawPhone,
      confirmationToken: sealLeadToken("mask_tok_01"),
      confirmationTokenHash: hashLeadToken("mask_tok_01"),
      status: "agent_pending_confirmation",
      source: "agent",
      planJson: { productIds: ["icon-water-2"] },
    };
    const call = mockReqRes({}, { token: "mask_tok_01" });
    await handleAgentConfirmGet(call.req, call.res);
    expect(call.getStatus()).toBe(200);
    const bodyStr = JSON.stringify(call.getJson());
    expect(bodyStr).not.toContain(rawPhone);
    expect(call.getJson().maskedPhone).toContain("****");
  });

  it("(f) confirm 21회 호출 시 21회째 429 레이트리밋 반환", async () => {
    const fixedIp = "192.168.10.99";
    const failKeyHash = crypto.createHash("sha256").update(`agentconfirm:fail:ip:${fixedIp}`).digest("hex").slice(0, 32);
    let lastStatus = 200;
    let lastJson: any = null;
    for (let i = 0; i < 21; i++) {
      mockDocs["lead-rate-01"] = {
        id: "lead-rate-01",
        confirmationToken: sealLeadToken("rate_tok_01"),
        confirmationTokenHash: hashLeadToken("rate_tok_01"),
        status: "agent_pending_confirmation",
        source: "agent",
      };
      // 실패 한도 카운터는 mock으로 0 유지 (토큰 실패 누적 방지)
      delete mockRateGuard[`limit_${failKeyHash}`];

      const call = mockReqRes({ token: "rate_tok_01", privacyAgreed: true, termsAgreed: true }, {}, fixedIp);
      await handleAgentConfirmPost(call.req, call.res);
      lastStatus = call.getStatus();
      lastJson = call.getJson();
      if (i < 20) {
        expect(call.getStatus()).toBe(200);
      }
    }
    expect(lastStatus).toBe(429);
    expect(lastJson?.message).toContain("확인 요청 한도를 초과했습니다");

    const ipKeyHash = crypto.createHash("sha256").update(`agentconfirm:ip:${fixedIp}`).digest("hex").slice(0, 32);
    const ipDoc = mockRateGuard["limit_" + ipKeyHash];
    expect(ipDoc).toBeDefined();
    expect(ipDoc.count).toBe(20);
    expect(ipDoc.timestamps.length).toBe(20);

    mockDocs["lead-rate-01"] = {
      id: "lead-rate-01",
      confirmationToken: sealLeadToken("rate_tok_01"),
      confirmationTokenHash: hashLeadToken("rate_tok_01"),
      status: "agent_pending_confirmation",
      source: "agent",
    };
    const otherIp = "192.168.10.100";
    const otherCall = mockReqRes({ token: "rate_tok_01", privacyAgreed: true, termsAgreed: true }, {}, otherIp);
    await handleAgentConfirmPost(otherCall.req, otherCall.res);
    expect(otherCall.getStatus()).toBe(200);

    const otherKeyHash = crypto.createHash("sha256").update(`agentconfirm:ip:${otherIp}`).digest("hex").slice(0, 32);
    const otherDoc = mockRateGuard["limit_" + otherKeyHash];
    expect(otherDoc).toBeDefined();
    expect(otherDoc.count).toBe(1);
    expect(Object.keys(mockRateGuard).filter((k) => k.startsWith("limit_")).length).toBe(2);
  });

  it("(h) IP 가드 runTransaction reject 시 fail-closed 예외를 던지고 확인 처리 0", async () => {
    const sealedTok = sealLeadToken("failclosed_tok");
    mockDocs["lead-failclosed"] = {
      id: "lead-failclosed",
      confirmationToken: sealedTok,
      confirmationTokenHash: hashLeadToken("failclosed_tok"),
      status: "agent_pending_confirmation",
      source: "agent",
      phone: "010-9999-8888",
    };
    (firestore as any).runTransaction.mockRejectedValueOnce(new Error("boom"));
    const call = mockReqRes({ token: "failclosed_tok", privacyAgreed: true, termsAgreed: true });
    await expect(handleAgentConfirmPost(call.req, call.res)).rejects.toThrow();
    expect(mockDocs["lead-failclosed"].confirmationToken).toBe(sealedTok);
    expect(mockDocs["lead-failclosed"].status).toBe("agent_pending_confirmation");
  });

  it("(i) 73시간 경과 웹 리드(source: web) 토큰으로 confirm 시 409 거부 및 phone·status 불변", async () => {
    mockDocs["lead-web-stale"] = {
      id: "lead-web-stale",
      confirmationToken: sealLeadToken("web_stale_tok"),
      confirmationTokenHash: hashLeadToken("web_stale_tok"),
      status: "new",
      source: "web",
      phone: "010-1234-5678",
      createdAt: new Date(Date.now() - 73 * 3600_000),
    };
    const call = mockReqRes({ token: "web_stale_tok", privacyAgreed: true, termsAgreed: true });
    await handleAgentConfirmPost(call.req, call.res);
    expect(call.getStatus()).toBe(409);
    // 문서의 phone·status 불변(unchanged) 단언
    expect(mockDocs["lead-web-stale"].phone).toBe("010-1234-5678");
    expect(mockDocs["lead-web-stale"].status).toBe("new");
  });

  it("(j) 커밋 반영 후 UNAVAILABLE(code 14) 오류 발생 시 재시도로 confirm 성공 및 transitioned: true", async () => {
    mockDocs["lead-retry-01"] = {
      id: "lead-retry-01",
      confirmationToken: sealLeadToken("retry_tok_01"),
      confirmationTokenHash: hashLeadToken("retry_tok_01"),
      status: "agent_pending_confirmation",
      source: "agent",
      phone: "010-1111-2222",
    };
    confirmTestTxSimulateMode = "throw_unavailable_once";
    const confirmRes = await confirmAgentConsultation("retry_tok_01", { privacyAgreed: true, termsAgreed: true });
    expect(confirmRes.status).toBe("confirmed");
    expect(confirmRes.transitioned).toBe(true);
    expect(mockDocs["lead-retry-01"].status).toBe("new");
    expect(mockConfirmEffects["lead-retry-01"]).toBeDefined();
    expect(mockConfirmEffects["lead-retry-01"].callId).toBeDefined();
  });

  it("(k) 커밋 반영 후 재시도 소진으로 throw 되어도 catch에서 callId 마커 복구로 confirm 성공", async () => {
    mockDocs["lead-catch-01"] = {
      id: "lead-catch-01",
      confirmationToken: sealLeadToken("catch_tok_01"),
      confirmationTokenHash: hashLeadToken("catch_tok_01"),
      status: "agent_pending_confirmation",
      source: "agent",
      phone: "010-1111-3333",
    };
    confirmTestTxSimulateMode = "throw_unavailable_exhausted";
    const confirmRes = await confirmAgentConsultation("catch_tok_01", { privacyAgreed: true, termsAgreed: true });
    expect(confirmRes.status).toBe("confirmed");
    expect(confirmRes.transitioned).toBe(true);
    expect(mockDocs["lead-catch-01"].status).toBe("new");
    expect(mockConfirmEffects["lead-catch-01"]).toBeDefined();
    expect(mockConfirmEffects["lead-catch-01"].callId).toBeDefined();
  });

  it("(l) 동의 없이 POST 시 400 CONSENT_REQUIRED, 문서 변경 0, IP fail 카운트 0", async () => {
    mockDocs["lead-consent-01"] = {
      id: "lead-consent-01",
      confirmationToken: sealLeadToken("consent_tok_01"),
      confirmationTokenHash: hashLeadToken("consent_tok_01"),
      status: "agent_pending_confirmation",
      source: "agent",
      phone: "010-5555-6666",
    };
    const ip = "192.168.1.50";
    const failKeyHash = crypto.createHash("sha256").update(`agentconfirm:fail:ip:${ip}`).digest("hex").slice(0, 32);

    const call = mockReqRes({ token: "consent_tok_01" }, {}, ip);
    await handleAgentConfirmPost(call.req, call.res);

    expect(call.getStatus()).toBe(400);
    expect(call.getJson().error).toBe("CONSENT_REQUIRED");
    // 문서 상태 변경 0회
    expect(mockDocs["lead-consent-01"].status).toBe("agent_pending_confirmation");
    // IP fail 카운트 0 (미생성)
    expect(mockRateGuard[`limit_${failKeyHash}`]).toBeUndefined();
  });

  it("(m) 동의 플래그 중 하나만 true일 경우 400 CONSENT_REQUIRED", async () => {
    mockDocs["lead-consent-02"] = {
      id: "lead-consent-02",
      confirmationToken: sealLeadToken("consent_tok_02"),
      confirmationTokenHash: hashLeadToken("consent_tok_02"),
      status: "agent_pending_confirmation",
      source: "agent",
    };

    const callPrivacyOnly = mockReqRes({ token: "consent_tok_02", privacyAgreed: true });
    await handleAgentConfirmPost(callPrivacyOnly.req, callPrivacyOnly.res);
    expect(callPrivacyOnly.getStatus()).toBe(400);
    expect(callPrivacyOnly.getJson().error).toBe("CONSENT_REQUIRED");

    const callTermsOnly = mockReqRes({ token: "consent_tok_02", termsAgreed: true });
    await handleAgentConfirmPost(callTermsOnly.req, callTermsOnly.res);
    expect(callTermsOnly.getStatus()).toBe(400);
    expect(callTermsOnly.getJson().error).toBe("CONSENT_REQUIRED");
  });

  it("(n) 둘 다 true일 경우 확정 처리 및 terms 3필드 (termsVersion, termsTextHash, termsAgreedAt) 저장", async () => {
    mockDocs["lead-consent-03"] = {
      id: "lead-consent-03",
      confirmationToken: sealLeadToken("consent_tok_03"),
      confirmationTokenHash: hashLeadToken("consent_tok_03"),
      status: "agent_pending_confirmation",
      source: "agent",
      phone: "010-7777-8888",
    };

    const call = mockReqRes({ token: "consent_tok_03", privacyAgreed: true, termsAgreed: true });
    await handleAgentConfirmPost(call.req, call.res);

    expect(call.getStatus()).toBe(200);
    const updated = mockDocs["lead-consent-03"];
    expect(updated.status).toBe("new");
    expect(updated.consentState).toBe("customer_confirmed");
    expect(updated.termsVersion).toBeDefined();
    expect(updated.termsTextHash).toBeDefined();
    expect(updated.termsAgreedAt).toBeDefined();

    const auditLog = mockAuditLogs.find((l) => l.action === "agent_intake_confirmed" && l.consultationId === "lead-consent-03");
    expect(auditLog).toBeDefined();
    expect(auditLog.privacyAgreed).toBe(true);
    expect(auditLog.termsAgreed).toBe(true);
    expect(auditLog.consentVersion).toBeDefined();
    expect(auditLog.termsVersion).toBeDefined();
    expect(auditLog.afterJson).toBeDefined();
    expect(auditLog.afterJson.consentVersion).toBeDefined();
    expect(auditLog.afterJson.consentTextHash).toBeDefined();
    expect(auditLog.afterJson.termsVersion).toBeDefined();
    expect(auditLog.afterJson.termsTextHash).toBeDefined();
    expect(auditLog.afterJson.privacyAgreed).toBe(true);
    expect(auditLog.afterJson.termsAgreed).toBe(true);
  });

  it("(o) confirmAgentConsultation 함수 자체 불변식: 동의 인자 누락 시 400 CONSENT_REQUIRED throw 및 문서 변경 0", async () => {
    mockDocs["lead-direct-guard"] = {
      id: "lead-direct-guard",
      confirmationToken: sealLeadToken("direct_tok"),
      confirmationTokenHash: hashLeadToken("direct_tok"),
      status: "agent_pending_confirmation",
      source: "agent",
    };
    await expect((confirmAgentConsultation as any)("direct_tok")).rejects.toMatchObject({
      code: "CONSENT_REQUIRED",
      statusCode: 400,
    });
    expect(mockDocs["lead-direct-guard"].status).toBe("agent_pending_confirmation");

    await expect(confirmAgentConsultation("direct_tok", { privacyAgreed: true, termsAgreed: false } as any)).rejects.toMatchObject({
      code: "CONSENT_REQUIRED",
      statusCode: 400,
    });
    expect(mockDocs["lead-direct-guard"].status).toBe("agent_pending_confirmation");
  });

  it("(p) 법률 메타가 null일 때 503 LEGAL_META_UNAVAILABLE throw 및 상태 보존", async () => {
    mockDocs["lead-meta-fail"] = {
      id: "lead-meta-fail",
      confirmationToken: sealLeadToken("meta_fail_tok"),
      confirmationTokenHash: hashLeadToken("meta_fail_tok"),
      status: "agent_pending_confirmation",
      source: "agent",
    };
    await expect(
      confirmAgentConsultation("meta_fail_tok", {
        privacyAgreed: true,
        termsAgreed: true,
        consentMeta: { consentVersion: null, consentTextHash: null },
      })
    ).rejects.toMatchObject({
      code: "LEGAL_META_UNAVAILABLE",
      statusCode: 503,
    });
    expect(mockDocs["lead-meta-fail"].status).toBe("agent_pending_confirmation");
  });

  it("(q) 동의 없는 400 요청은 IP 레이트가드(rate_guard) 문서를 전혀 생성하지 않음 (P2 순서)", async () => {
    mockDocs["lead-p2-order"] = {
      id: "lead-p2-order",
      confirmationToken: sealLeadToken("p2_tok"),
      confirmationTokenHash: hashLeadToken("p2_tok"),
      status: "agent_pending_confirmation",
      source: "agent",
    };
    const ip = "10.20.30.40";
    const call = mockReqRes({ token: "p2_tok" }, {}, ip);
    await handleAgentConfirmPost(call.req, call.res);
    expect(call.getStatus()).toBe(400);
    expect(call.getJson().error).toBe("CONSENT_REQUIRED");
    expect(Object.keys(mockRateGuard).length).toBe(0);
  });
});
