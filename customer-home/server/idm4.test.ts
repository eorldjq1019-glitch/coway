import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const store = new Map<string, any>();
let failTx = false;

function assertNoUndefined(obj: any, path = ""): void {
  if (obj === undefined) {
    throw new Error(`Cannot use "undefined" as a Firestore value (found in field ${path || "root"})`);
  }
  if (obj && typeof obj === "object" && !(obj instanceof Date)) {
    for (const [key, val] of Object.entries(obj)) {
      assertNoUndefined(val, path ? `${path}.${key}` : key);
    }
  }
}

function makeDocRef(path: string): any {
  const parts = path.split("/");
  const id = parts[parts.length - 1];
  return {
    id,
    path,
    get: async () => ({
      exists: store.has(path),
      id,
      data: () => store.get(path),
    }),
    set: async (data: any, opts?: any) => {
      assertNoUndefined(data);
      const existing = opts?.merge ? store.get(path) || {} : {};
      store.set(path, { ...existing, ...data });
    },
    update: async (data: any) => {
      assertNoUndefined(data);
      const existing = store.get(path) || {};
      store.set(path, { ...existing, ...data });
    },
    delete: async () => {
      store.delete(path);
    },
    create: async (data: any) => {
      assertNoUndefined(data);
      if (store.has(path)) {
        const err: any = new Error("ALREADY_EXISTS: document already exists");
        err.code = 6;
        throw err;
      }
      store.set(path, { ...data });
    },
  };
}

function makeColRef(colName: string): any {
  return {
    path: colName,
    doc: (id?: string) => makeDocRef(id ? `${colName}/${id}` : `${colName}/gen_${Math.random().toString(36).slice(2, 9)}`),
    add: async (data: any) => {
      assertNoUndefined(data);
      const id = `gen_${Math.random().toString(36).slice(2, 9)}`;
      const docPath = `${colName}/${id}`;
      store.set(docPath, { ...data });
      return makeDocRef(docPath);
    },
    where: (field: string, op: string, val: any) => {
      const getFiltered = () => {
        const docs: any[] = [];
        for (const [key, item] of store.entries()) {
          if (!key.startsWith(`${colName}/`)) continue;
          const docId = key.split("/")[1];
          if (op === "==" && item[field] === val) {
            docs.push({ id: docId, ref: makeDocRef(key), data: () => item });
          }
        }
        return docs;
      };
      return {
        limit: (limitCount: number) => ({
          get: async () => {
            const all = getFiltered().slice(0, limitCount);
            return { empty: all.length === 0, docs: all, size: all.length };
          },
        }),
        get: async () => {
          const all = getFiltered();
          return { empty: all.length === 0, docs: all, size: all.length };
        },
      };
    },
    orderBy: (field: string, _dir?: string) => ({
      get: async () => {
        const docs: any[] = [];
        for (const [key, item] of store.entries()) {
          if (!key.startsWith(`${colName}/`)) continue;
          const docId = key.split("/")[1];
          docs.push({ id: docId, ref: makeDocRef(key), data: () => item });
        }
        docs.sort((a, b) => String(a.data()[field] || "").localeCompare(String(b.data()[field] || "")));
        return { empty: docs.length === 0, docs, size: docs.length };
      },
    }),
  };
}

class MockTx {
  writes: (() => void)[] = [];
  async get(target: any) {
    if (typeof target.limit === "function" || typeof target.get === "function") {
      const snap = await target.get();
      return snap;
    }
    const exists = store.has(target.path);
    return {
      exists,
      id: target.id,
      data: () => store.get(target.path),
    };
  }
  create(ref: any, data: any) {
    assertNoUndefined(data);
    if (store.has(ref.path)) {
      const err: any = new Error("ALREADY_EXISTS: document already exists");
      err.code = 6;
      throw err;
    }
    this.writes.push(() => {
      store.set(ref.path, { ...data });
    });
  }
  set(ref: any, data: any, opts?: any) {
    assertNoUndefined(data);
    this.writes.push(() => {
      const existing = opts?.merge ? store.get(ref.path) || {} : {};
      store.set(ref.path, { ...existing, ...data });
    });
  }
  update(ref: any, data: any) {
    assertNoUndefined(data);
    this.writes.push(() => {
      const existing = store.get(ref.path) || {};
      store.set(ref.path, { ...existing, ...data });
    });
  }
  delete(ref: any) {
    this.writes.push(() => {
      store.delete(ref.path);
    });
  }
}

let txQueue: Promise<any> = Promise.resolve();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => makeColRef(name),
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const run = async () => {
        const tx = new MockTx();
        const result = await cb(tx);
        if (failTx) {
          throw new Error("Simulated transaction rollback");
        }
        for (const w of tx.writes) w();
        return result;
      };
      const res = txQueue.then(run, run);
      txQueue = res.then(() => {}, () => {});
      return res;
    },
  },
}));

const mockGenerateImage = vi.fn();
vi.mock("./_core/imageGeneration.js", () => ({
  generateImage: (args: any) => mockGenerateImage(args),
}));

vi.mock("./storage.js", () => ({
  storagePut: vi.fn(async (key: string) => ({ key, url: `https://storage.test/${key}` })),
  storageGetSignedUrl: vi.fn(async () => "https://storage.test/source-signed"),
}));

const mockRecordLlmUsage = vi.fn();
vi.mock("./db/llmUsage.js", () => ({
  recordLlmUsage: vi.fn(async (args: any) => mockRecordLlmUsage(args)),
  summarizeLlmUsage: vi.fn(async () => ({})),
}));

import { claimAiJob, finishAiJob, failAiJob } from "./db/aiJobClaim.js";
import { adminAssetsRouter } from "./routers/adminAssets.js";
import { llmOpsRouter } from "./routers/llmOps.js";
import { createLeadSurvey } from "./db/partnerSurveys.js";
import { submitPartnerReview } from "./db/partnerOnboarding.js";
import { createReferralCode } from "./db/partnerReferrals.js";
import { ensureMessageTemplates, upsertMessageTemplate, listMessageTemplates } from "./db/partnerMessaging.js";
import { requestApprovalOnce } from "./db/approvalRequest.js";
import { auditOnce } from "./db/settlementAudit.js";

describe("IDM4 멱등성 종합 시험 suite (idm4.test.ts)", () => {
  beforeEach(() => {
    store.clear();
    failTx = false;
    txQueue = Promise.resolve();
    vi.clearAllMocks();
  });

  describe("1. claimAiJob 단위 시험", () => {
    it("claimed: 첫 작업 시 소유권 획득", async () => {
      const res = await claimAiJob("translate", "h-1");
      expect(res.claimed).toBe(true);
      if (res.claimed) {
        expect(typeof res.owner).toBe("string");
      }
    });

    it("busy: 2분 이내 진행 중인 작업 재시도 시 busy 반환", async () => {
      const c1 = await claimAiJob("translate", "h-1");
      expect(c1.claimed).toBe(true);
      const c2 = await claimAiJob("translate", "h-1");
      expect(c2.claimed).toBe(false);
      expect(c2.busy).toBe(true);
    });

    it("done 재사용: 작업 완료 후에는 저장된 result 반환", async () => {
      const c1 = await claimAiJob("translate", "h-1");
      if (!c1.claimed) throw new Error("Expected claimed");
      await finishAiJob("translate", "h-1", c1.owner, { translated: "ok" });
      const c2 = await claimAiJob("translate", "h-1");
      expect(c2.claimed).toBe(false);
      expect(c2.result).toEqual({ translated: "ok" });
    });

    it("2분 초과 재차지: 2분이 지난 stale processing 작업은 새 owner가 차지", async () => {
      const staleTime = new Date(Date.now() - 3 * 60 * 1000);
      store.set("aiJobs/translate_h-stale", { status: "processing", owner: "old-owner", startedAt: staleTime });
      const c2 = await claimAiJob("translate", "h-stale");
      expect(c2.claimed).toBe(true);
      if (c2.claimed) {
        expect(c2.owner).not.toBe("old-owner");
      }
    });

    it("옛 owner의 finish는 무시된다", async () => {
      store.set("aiJobs/translate_h-claim", { status: "processing", owner: "new-owner", startedAt: new Date() });
      await finishAiJob("translate", "h-claim", "old-owner", { stale: true });
      const doc = store.get("aiJobs/translate_h-claim");
      expect(doc.status).toBe("processing");
      expect(doc.result).toBeUndefined();
    });

    it("fail 후 재차지: failAiJob 호출 시 문서가 삭제되어 다음 요청이 선점", async () => {
      const c1 = await claimAiJob("translate", "h-fail");
      if (!c1.claimed) throw new Error("Expected claimed");
      await failAiJob("translate", "h-fail", c1.owner);
      expect(store.has("aiJobs/translate_h-fail")).toBe(false);
      const c2 = await claimAiJob("translate", "h-fail");
      expect(c2.claimed).toBe(true);
    });
  });

  describe("2. 제품 사진 배경 제거 동시 두 번 → generateImage 1회", () => {
    it("동일 사진 동시 업로드 시 하나는 성공하고 하나는 CONFLICT 에러로 1회만 생성", async () => {
      mockGenerateImage.mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 20));
        return { url: "https://ai.test/result.png" };
      });
      const samplePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);
      const base64 = samplePng.toString("base64");
      const caller = adminAssetsRouter.createCaller({
        user: { id: "a1", openId: "admin-1", role: "president", email: "admin@test.com" },
      } as any);

      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => samplePng.buffer.slice(samplePng.byteOffset, samplePng.byteOffset + samplePng.byteLength),
      }));

      const input = {
        assetType: "product" as const,
        entityId: "prod-1",
        fileName: "p1.png",
        mimeType: "image/png" as const,
        byteSize: samplePng.byteLength,
        base64,
        removeBackground: true,
      };

      const p1 = caller.upload(input);
      const p2 = caller.upload(input);

      const [r1, r2] = await Promise.allSettled([p1, p2]);
      const successes = [r1, r2].filter((r) => r.status === "fulfilled");
      const rejections = [r1, r2].filter((r) => r.status === "rejected");

      expect(successes.length).toBe(1);
      expect(rejections.length).toBe(1);
      if (rejections[0].status === "rejected") {
        expect((rejections[0].reason as any).message).toContain("같은 사진의 배경 제거가 진행 중입니다");
      }
      expect(mockGenerateImage).toHaveBeenCalledTimes(1);

      vi.unstubAllGlobals();
    });
  });

  describe("3. 번역 같은 입력 두 번 → Gemini fetch 1·recordLlmUsage 1", () => {
    it("같은 입력 번역 재시도 시 캐시가 사용되어 fetch와 recordLlmUsage가 1회만 호출", async () => {
      store.set("systemConfigurations/llm.gemini", { valueJson: { apiKey: "test-gemini-key" } });
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ en: { name: "Coway Water Purifier" } }) }] } }],
          usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 10 },
        }),
      });
      vi.stubGlobal("fetch", mockFetch);

      const caller = llmOpsRouter.createCaller({
        user: { id: "p1", openId: "pres-1", role: "president", email: "pres@test.com" },
      } as any);

      const input = { name: "코웨이 정수기", targetLangs: ["en"] };
      const res1 = await caller.translateProductText(input);
      expect(res1.ok).toBe(true);

      const res2 = await caller.translateProductText(input);
      expect(res2.ok).toBe(true);
      expect(res2.results).toEqual({ en: { name: "Coway Water Purifier" } });

      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockRecordLlmUsage).toHaveBeenCalledTimes(1);

      const cachedAudits = Array.from(store.values()).filter((v) => v.action === "llm.translate.cached");
      expect(cachedAudits.length).toBe(1);

      vi.unstubAllGlobals();
    });
  });

  describe("4. 설문: 기존 자동 ID 문서만 있는 상담 → 새로 만들지 않고 그 토큰", () => {
    it("과거 자동 ID로 생성된 설문 문서가 있으면 그 토큰을 재사용", async () => {
      store.set("leadSurveys/legacy-auto-id-1", {
        consultationId: "consult-77",
        accessToken: "legacy-token-abc",
        createdAt: new Date(),
      });

      const token1 = await createLeadSurvey("consult-77");
      expect(token1).toBe("legacy-token-abc");

      const token2 = await createLeadSurvey("consult-77");
      expect(token2).toBe("legacy-token-abc");

      const allSurveys = Array.from(store.entries()).filter(([k]) => k.startsWith("leadSurveys/"));
      expect(allSurveys.length).toBe(1);
    });
  });

  describe("5. 심사 같은 결과 두 번 → 알림 1, 결과 바뀌면 2", () => {
    it("파트너 심사 동일 결과 연속 저장 시 앱 알림은 1건만 유지", async () => {
      const partnerId = "partner-100";
      const input = {
        idVerified: true,
        bankAccountVerified: true,
        trainingCompleted: true,
        reviewStatus: "approved" as const,
        reviewNotes: "적격 파트너 승인",
        reviewerId: "admin-1",
      };

      await submitPartnerReview(partnerId, input);
      await submitPartnerReview(partnerId, input);

      let notifs = Array.from(store.entries()).filter(([k]) => k.startsWith("appNotifications/"));
      expect(notifs.length).toBe(1);

      await submitPartnerReview(partnerId, {
        ...input,
        reviewNotes: "적격 파트너 승인 (특별 인센티브 대상)",
      });
      notifs = Array.from(store.entries()).filter(([k]) => k.startsWith("appNotifications/"));
      expect(notifs.length).toBe(2);
    });
  });

  describe("6. 추천 코드 같은 코드 동시 → 하나 CONFLICT", () => {
    it("동일 추천인 코드 생성 시 두 번째는 CONFLICT throw", async () => {
      await createReferralCode({ code: "CWDUPE", label: "테스터1" });

      await expect(
        createReferralCode({ code: "CWDUPE", label: "테스터2" })
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: "코드 생성 중 충돌이 발생했습니다. 다시 시도해 주세요.",
      });
    });
  });

  describe("7. 템플릿 같은 키 → 문서 1", () => {
    it("ensure 및 upsert 중복 호출 시 동일 키는 단일 문서 유지", async () => {
      await ensureMessageTemplates();
      const all1 = await listMessageTemplates();
      expect(all1.length).toBeGreaterThanOrEqual(3);

      await upsertMessageTemplate({
        templateKey: "thank_you",
        name: "접수 감사",
        channel: "sms",
        body: "커스텀 문구",
        enabled: true,
      });

      await ensureMessageTemplates();
      const all2 = await listMessageTemplates();
      const thankYous = all2.filter((t) => t.templateKey === "thank_you");
      expect(thankYous.length).toBe(1);
      expect(thankYous[0].body).toBe("커스텀 문구");
    });
  });

  describe("8. 승인 재요청 동시 두 번 → 알림 1, 트랜잭션 실패 → 시각도 알림도 없음", () => {
    it("10분 이내 승인 재요청 시 TOO_MANY_REQUESTS throw 및 알림 1건", async () => {
      const user = { openId: "open-user-42", name: "홍길동", email: "hong@coway.test" };
      store.set("users/open-user-42", { name: "홍길동" });

      const res1 = await requestApprovalOnce(user);
      expect(res1.success).toBe(true);

      let notifs = Array.from(store.entries()).filter(([k]) => k.startsWith("operatorNotifications/"));
      expect(notifs.length).toBe(1);

      await expect(requestApprovalOnce(user)).rejects.toMatchObject({
        code: "TOO_MANY_REQUESTS",
        message: "재승인 요청은 10분에 1회만 가능합니다.",
      });

      notifs = Array.from(store.entries()).filter(([k]) => k.startsWith("operatorNotifications/"));
      expect(notifs.length).toBe(1);
    });

    it("트랜잭션 커밋 실패 시 사용자 시각 갱신도 알림 문서 생성도 롤백", async () => {
      const user = { openId: "open-user-fail", name: "실패자", email: "fail@coway.test" };
      store.set("users/open-user-fail", { name: "실패자" });
      failTx = true;

      await expect(requestApprovalOnce(user)).rejects.toThrow("Simulated transaction rollback");

      const userDoc = store.get("users/open-user-fail");
      expect(userDoc.lastApprovalRequestAt).toBeUndefined();

      const notifs = Array.from(store.entries()).filter(([k]) => k.startsWith("operatorNotifications/"));
      expect(notifs.length).toBe(0);
    });
  });

  describe("9. 월 정산 같은 키 재시도 → 감사 1", () => {
    it("auditOnce로 동일 ID 재시도 시 auditLogs 문서 1건만 보존", async () => {
      const auditId = "settle_close_2026-09_all_my-idemp-1";
      const payload = {
        actorId: "pres-1",
        actorEmail: "pres@test.com",
        action: "settlement.close",
        entityType: "settlement",
        entityId: "2026-09",
        afterJson: { yearMonth: "2026-09", status: "closed" },
      };

      await auditOnce(auditId, payload);
      await auditOnce(auditId, payload);

      const logs = Array.from(store.entries()).filter(([k]) => k === `auditLogs/${auditId}`);
      expect(logs.length).toBe(1);
    });
  });
});
