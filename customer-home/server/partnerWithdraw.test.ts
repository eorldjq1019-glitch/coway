import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import { validateReferralCode } from "./db/referrals.js";

const referralCodesStore: Record<string, any> = {};
const consultationRequestsStore: Record<string, any> = {};
const auditLogs: any[] = [];
let writeCount = 0;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      let written = false;
      const tx = {
        get: async (ref: any) => {
          if (written) throw new Error("READ_AFTER_WRITE_VIOLATION");
          return ref.get();
        },
        update: async (ref: any, d: any) => {
          written = true;
          writeCount++;
          return ref.update(d);
        },
      };
      return cb(tx);
    }),
    collection: vi.fn((colName: string) => {
      if (colName === "referralCodes") {
        return {
          doc: vi.fn((id: string) => ({
            id,
            get: vi.fn(async () => ({
              exists: Boolean(referralCodesStore[id]),
              data: () => referralCodesStore[id],
            })),
            update: vi.fn(async (d: any) => {
              writeCount++;
              referralCodesStore[id] = { ...referralCodesStore[id], ...d };
            }),
          })),
          where: vi.fn((f1: string, _op1: string, v1: any) => ({
            where: vi.fn((f2: string, _op2: string, v2: any) => ({
              limit: vi.fn(() => ({
                get: vi.fn(async () => {
                  const matching = Object.values(referralCodesStore).filter(
                    (d) => d[f1] === v1 && d[f2] === v2
                  );
                  return {
                    empty: matching.length === 0,
                    docs: matching.map((d) => ({ id: d.code, data: () => d })),
                  };
                }),
              })),
            })),
          })),
        };
      }
      if (colName === "consultationRequests") {
        function makeConsultQuery(filters: Array<{ f: string; v: any; op: string }> = []) {
          const q: any = {
            where: vi.fn((f: string, op: string, v: any) => makeConsultQuery([...filters, { f, op, v }])),
            limit: vi.fn(() => q),
            get: vi.fn(async () => {
              let docs = Object.values(consultationRequestsStore);
              for (const { f, op, v } of filters) {
                if (op === "==") docs = docs.filter((d) => d[f] === v);
                else if (op === "in" && Array.isArray(v)) docs = docs.filter((d) => v.includes(d[f]));
              }
              return {
                empty: docs.length === 0,
                docs: docs.map((d) => ({ id: d.id, data: () => d })),
              };
            }),
          };
          return q;
        }
        return {
          ...makeConsultQuery(),
          doc: vi.fn((id: string) => ({
            id,
            get: vi.fn(async () => ({
              exists: Boolean(consultationRequestsStore[id]),
              data: () => consultationRequestsStore[id],
            })),
            update: vi.fn(async (d: any) => {
              writeCount++;
              consultationRequestsStore[id] = { ...consultationRequestsStore[id], ...d };
            }),
          })),
        };
      }
      return {
        doc: vi.fn((id: string) => ({
          id,
          get: vi.fn(async () => ({ exists: false, data: () => ({}) })),
          update: vi.fn(async () => { writeCount++; }),
        })),
      };
    }),
  },
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    createAuditLog: vi.fn(async (data: any) => { auditLogs.push(data); }),
  };
});

function makeCaller(user: any) {
  return appRouter.createCaller({ user, req: { headers: {} } as any, res: {} as any } as any);
}

describe("SJ3: partnerWithdraw server router tests", () => {
  beforeEach(() => {
    for (const k of Object.keys(referralCodesStore)) delete referralCodesStore[k];
    for (const k of Object.keys(consultationRequestsStore)) delete consultationRequestsStore[k];
    auditLogs.length = 0;
    writeCount = 0;
  });

  it("① agent·manager -> FORBIDDEN, 쓰기·감사 0회", async () => {
    referralCodesStore["CW1"] = { code: "CW1", enabled: true };
    const agentCaller = makeCaller({ id: "ag-1", openId: "ag-1", role: "agent" });
    await expect(agentCaller.partnerWithdraw.withdraw({ code: "CW1", reason: "사유입력" })).rejects.toThrow(/권한|FORBIDDEN/);
    expect(writeCount).toBe(0);
    expect(auditLogs.length).toBe(0);

    const mgrCaller = makeCaller({ id: "mg-1", openId: "mg-1", role: "manager" });
    await expect(mgrCaller.partnerWithdraw.withdraw({ code: "CW1", reason: "사유입력" })).rejects.toThrow(/권한|FORBIDDEN/);
    expect(writeCount).toBe(0);
    expect(auditLogs.length).toBe(0);
  });

  it("② president -> 코드 enabled false·withdrawnAt·withdrawReason, 지원서 partnerApprovalStatus 'withdrawn', 감사 1회(전화·이름 없음)", async () => {
    referralCodesStore["CW1"] = {
      code: "CW1",
      enabled: true,
      ownerConsultationId: "c-100",
      phone: "010-9999-8888",
      ownerName: "홍길동",
    };
    consultationRequestsStore["c-100"] = { id: "c-100", partnerApprovalStatus: "approved" };

    const presCaller = makeCaller({ id: "p-1", openId: "pres-user", role: "president", email: "pres@coway.test" });
    const res = await presCaller.partnerWithdraw.withdraw({ code: "CW1", reason: "본인 요청으로 인한 탈퇴" });
    expect(res).toEqual({ withdrawn: true });

    const updatedCode = referralCodesStore["CW1"];
    expect(updatedCode.enabled).toBe(false);
    expect(updatedCode.withdrawnAt).toBeInstanceOf(Date);
    expect(updatedCode.withdrawnBy).toBe("pres-user");
    expect(updatedCode.withdrawReason).toBe("본인 요청으로 인한 탈퇴");

    const updatedConsult = consultationRequestsStore["c-100"];
    expect(updatedConsult.partnerApprovalStatus).toBe("withdrawn");
    expect(updatedConsult.withdrawnAt).toBeInstanceOf(Date);

    expect(auditLogs.length).toBe(1);
    const log = auditLogs[0];
    expect(log.action).toBe("partner.withdraw");
    expect(log.entityType).toBe("referral_code");
    expect(log.entityId).toBe("CW1");
    expect(log.afterJson).toEqual({
      reason: "본인 요청으로 인한 탈퇴",
      ownerConsultationId: "c-100",
    });
    const serialized = JSON.stringify(log);
    expect(serialized).not.toContain("010-9999-8888");
    expect(serialized).not.toContain("홍길동");
  });

  it("③ 이미 탈퇴 -> alreadyWithdrawn, 쓰기·감사 0회", async () => {
    referralCodesStore["CW1"] = { code: "CW1", enabled: false, withdrawnAt: new Date(), ownerConsultationId: "c-100" };
    const presCaller = makeCaller({ id: "p-1", openId: "pres-user", role: "president" });
    const wBefore = writeCount;
    const aBefore = auditLogs.length;

    const res = await presCaller.partnerWithdraw.withdraw({ code: "CW1", reason: "중복 탈퇴 시도" });
    expect(res).toEqual({ alreadyWithdrawn: true });
    expect(writeCount).toBe(wBefore);
    expect(auditLogs.length).toBe(aBefore);
  });

  it("④ 없는 코드 NOT_FOUND", async () => {
    const presCaller = makeCaller({ id: "p-1", openId: "pres-user", role: "president" });
    await expect(presCaller.partnerWithdraw.withdraw({ code: "NOT_FOUND_CODE", reason: "탈퇴 시도" })).rejects.toThrow("없는 추천 코드예요");
  });

  it("⑤ ownerConsultationId 없거나 문서 없음 -> 코드만 끔", async () => {
    referralCodesStore["CW_NO_OWNER"] = { code: "CW_NO_OWNER", enabled: true };
    const presCaller = makeCaller({ id: "p-1", openId: "pres-user", role: "president" });
    const res1 = await presCaller.partnerWithdraw.withdraw({ code: "CW_NO_OWNER", reason: "지원서 없음" });
    expect(res1).toEqual({ withdrawn: true });
    expect(referralCodesStore["CW_NO_OWNER"].enabled).toBe(false);

    referralCodesStore["CW_DOC_MISSING"] = { code: "CW_DOC_MISSING", enabled: true, ownerConsultationId: "missing-c" };
    const res2 = await presCaller.partnerWithdraw.withdraw({ code: "CW_DOC_MISSING", reason: "지원서 문서 누락" });
    expect(res2).toEqual({ withdrawn: true });
    expect(referralCodesStore["CW_DOC_MISSING"].enabled).toBe(false);
  });

  it("⑥ 탈퇴 뒤 validateReferralCode(같은 목) 가 그 코드를 무효로 판정", async () => {
    referralCodesStore["CW_TO_INVALID"] = { code: "CW_TO_INVALID", enabled: true };
    const beforeVal = await validateReferralCode("CW_TO_INVALID");
    expect(beforeVal.valid).toBe(true);

    const presCaller = makeCaller({ id: "p-1", openId: "pres-user", role: "president" });
    await presCaller.partnerWithdraw.withdraw({ code: "CW_TO_INVALID", reason: "탈퇴 처리" });

    const afterVal = await validateReferralCode("CW_TO_INVALID");
    expect(afterVal.valid).toBe(false);
  });
});
