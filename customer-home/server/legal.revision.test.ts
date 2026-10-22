import { describe, expect, it, vi, beforeEach } from "vitest";

// In-memory Firestore store with ACID transaction support
interface DocData {
  data?: any;
  history: Map<string, any>;
}

const store = new Map<string, DocData>();
const txCalls = { runTransaction: 0, docSet: 0, docCreate: 0, histSet: 0, histCreate: 0, auditCreate: 0 };

let txLock = Promise.resolve();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      txCalls.runTransaction++;
      const prev = txLock;
      let release: () => void;
      txLock = new Promise((resolve) => { release = resolve; });
      await prev;

      try {
        // Staging buffer for atomic commit
        const pendingDocSets = new Map<string, any>();
        const pendingHistCreates = new Map<string, { vId: string; val: any }[]>();
        let stagedAuditCount = 0;

        const tx = {
          get: async (ref: any) => ref.txGet(),
          set: (ref: any, val: any) => ref.txSet(val, pendingDocSets),
          create: (ref: any, val: any) => ref.txCreate(val, pendingHistCreates),
        };

        const result = await cb(tx);

        // Commit phase
        for (const [docId, val] of pendingDocSets.entries()) {
          txCalls.docSet++;
          let e = store.get(docId);
          if (!e) {
            e = { history: new Map() };
            store.set(docId, e);
          }
          e.data = { ...val };
        }

        for (const [docId, list] of pendingHistCreates.entries()) {
          let e = store.get(docId);
          if (!e) {
            e = { history: new Map() };
            store.set(docId, e);
          }
          for (const item of list) {
            txCalls.histCreate++;
            e.history.set(item.vId, { ...item.val });
          }
        }

        txCalls.auditCreate += stagedAuditCount;
        return result;
      } finally {
        release!();
      }
    },
    collection: (colName: string) => {
      if (colName === "auditLogs") {
        return {
          doc: (id?: string) => ({
            id: id || "mock-audit-id",
            txCreate: (data: any) => {
              if (data?.actorId === "fail-audit" || data?.failAudit) {
                throw new Error("Audit log write failed in tx");
              }
            },
          }),
        };
      }
      if (colName !== "legal_docs") return {} as any;
      return {
        doc: (docId: string) => {
          const getEntry = () => {
            let e = store.get(docId);
            if (!e) {
              e = { data: undefined, history: new Map() };
              store.set(docId, e);
            }
            return e;
          };
          return {
            id: docId,
            get: async () => {
              const e = getEntry();
              return { exists: e.data !== undefined, data: () => (e.data ? { ...e.data } : undefined) };
            },
            set: async (val: any) => {
              txCalls.docSet++;
              getEntry().data = { ...val };
            },
            txGet: async () => {
              const e = getEntry();
              return { exists: e.data !== undefined, data: () => (e.data ? { ...e.data } : undefined) };
            },
            txSet: (val: any, pending: Map<string, any>) => {
              pending.set(docId, { ...val });
            },
            txCreate: (val: any) => {
              const e = getEntry();
              if (e.data !== undefined) throw new Error("Document already exists");
              e.data = { ...val };
            },
            collection: (subCol: string) => {
              if (subCol !== "history") return {} as any;
              return {
                doc: (vId: string) => ({
                  txGet: async () => {
                    const e = getEntry();
                    const item = e.history.get(vId);
                    return { exists: item !== undefined, data: () => (item ? { ...item } : undefined) };
                  },
                  txSet: (val: any) => {
                    txCalls.histSet++;
                    getEntry().history.set(vId, { ...val });
                  },
                  txCreate: (val: any, pending: Map<string, any[]>) => {
                    const e = getEntry();
                    if (e.history.has(vId)) throw new Error("History already exists");
                    const list = pending.get(docId) || [];
                    list.push({ vId, val: { ...val } });
                    pending.set(docId, list);
                  },
                }),
              };
            },
          };
        },
      };
    },
  },
}));

import { getLegalDoc, updateLegalDoc } from "./db/legalDocs.js";
import { legalRouter } from "./routers/legal.js";
import { TRPCError } from "@trpc/server";

const presidentCtx = { user: { openId: "pres-1", email: "p@x.com", name: "총괄대표", role: "president" } } as any;

describe("PL-B6a: 약관 개정 무결성 및 원자화 검증", () => {
  beforeEach(() => {
    store.clear();
    txLock = Promise.resolve();
    txCalls.runTransaction = 0;
    txCalls.docSet = 0;
    txCalls.docCreate = 0;
    txCalls.histSet = 0;
    txCalls.histCreate = 0;
    txCalls.auditCreate = 0;
  });

  describe("1. 읽기 전용 조회", () => {
    it("문서 없음 → get 결과가 기본 문서·set/create/update 호출 0회", async () => {
      const doc = await getLegalDoc("privacy_policy");
      expect(doc).toBeDefined();
      expect(doc.version).toBe(1);
      expect(doc.effectiveDate).toBe("2026-09-18");
      expect(doc.updatedAt).toBe("2026-09-18T00:00:00+09:00");
      expect(doc.title).toBe("개인정보처리방침");
      expect(txCalls.docSet).toBe(0);
      expect(txCalls.docCreate).toBe(0);
      expect(txCalls.runTransaction).toBe(0);
    });
  });

  describe("2. 원자 개정(기대 버전) & 동시성", () => {
    it("동시 update 2건(둘 다 expectedVersion 1, 트랜잭션 재실행 목) -> 하나 성공 하나 CONFLICT", async () => {
      const p1 = updateLegalDoc("privacy_policy", "# 개정 내용 1234567890", "2026-10-01", "admin1", 1);
      const p2 = updateLegalDoc("privacy_policy", "# 동시 변경 1234567890", "2026-10-01", "admin2", 1);

      const results = await Promise.allSettled([p1, p2]);
      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      const err = (rejected[0] as PromiseRejectedResult).reason;
      expect(err).toBeInstanceOf(TRPCError);
      expect((err as TRPCError).code).toBe("CONFLICT");
      expect((err as TRPCError).message).toContain("다른 사람이 먼저 개정했습니다");
    });

    it("history 쓰기는 create 만(set 0회)", async () => {
      await updateLegalDoc("privacy_policy", "# 개정 내용 1234567890", "2026-10-01", "admin", 1);
      expect(txCalls.histCreate).toBe(1);
      expect(txCalls.histSet).toBe(0);
    });

    it("expectedVersion 불일치 → CONFLICT·쓰기 0회", async () => {
      await expect(
        updateLegalDoc("privacy_policy", "# 새 내용 1234567890", "2026-10-01", "admin", 999)
      ).rejects.toMatchObject({
        code: "CONFLICT",
      });
      expect(txCalls.docSet).toBe(0);
      expect(txCalls.histCreate).toBe(0);
    });

    it("문서 없음에서 첫 개정(expectedVersion 1) → history v1(기본 본문)·문서 v2", async () => {
      const res = await updateLegalDoc("privacy_policy", "# 버전 2 내용 1234567890", "2026-10-01", "admin", 1);
      expect(res.version).toBe(2);
      expect(res.effectiveDate).toBe("2026-10-01");
      const hist = store.get("privacy_policy")?.history.get("1");
      expect(hist).toBeDefined();
      expect(hist.version).toBe(1);
      expect(hist.effectiveDate).toBe("2026-09-18");
      expect(hist.updatedBy).toBe("system_init");
    });

    it("title·updatedBy 없는 문서 → 기본값으로 저장, undefined 필드 0", async () => {
      store.set("privacy_policy", {
        data: {
          contentMd: "# 레거시 내용 1234567890",
          effectiveDate: "2026-01-01",
          version: 1,
        },
        history: new Map(),
      });

      const res = await updateLegalDoc("privacy_policy", "# 개정본 1234567890", "2026-10-01", "admin", 1);
      expect(res.title).toBe("개인정보처리방침");
      expect(res.updatedBy).toBe("admin");

      const savedData = store.get("privacy_policy")?.data;
      for (const [key, val] of Object.entries(savedData || {})) {
        expect(val, `필드 ${key}가 undefined면 안 됨`).not.toBeUndefined();
      }
    });

    it("감사 쓰기가 트랜잭션 안에서 실패 → 문서·이력 모두 미변경", async () => {
      await expect(
        updateLegalDoc("privacy_policy", "# 실패할 본문 1234567890", "2026-10-01", "admin", 1, {
          actorId: "fail-audit",
        })
      ).rejects.toThrow("Audit log write failed in tx");

      expect(store.get("privacy_policy")?.data).toBeUndefined();
      expect(store.get("privacy_policy")?.history.size ?? 0).toBe(0);
    });

    it("같은 버전 이력이 이미 있고 내용이 current 와 같음 → 개정 성공·history create 0회", async () => {
      // 옛 비원자 코드가 이력만 쓰고 본문 저장에 실패한 흔적 재현
      const defaultDoc = await getLegalDoc("privacy_policy");
      store.set("privacy_policy", {
        data: {
          title: defaultDoc.title,
          contentMd: defaultDoc.contentMd,
          version: 1,
          effectiveDate: defaultDoc.effectiveDate,
          updatedAt: defaultDoc.updatedAt,
          updatedBy: defaultDoc.updatedBy,
        },
        history: new Map([
          [
            "1",
            {
              version: 1,
              contentMd: defaultDoc.contentMd,
              effectiveDate: defaultDoc.effectiveDate,
              archivedAt: "2026-09-18T00:00:00Z",
              updatedBy: defaultDoc.updatedBy,
            },
          ],
        ]),
      });

      const res = await updateLegalDoc("privacy_policy", "# 새 버전 1234567890", "2026-10-01", "admin", 1);
      expect(res.version).toBe(2);
      expect(txCalls.histCreate).toBe(0); // create 건너뜀
    });

    it("같은 버전 이력이 이미 있는데 내용이 다름 → CONFLICT·쓰기 0회", async () => {
      const defaultDoc = await getLegalDoc("privacy_policy");
      store.set("privacy_policy", {
        data: {
          title: defaultDoc.title,
          contentMd: defaultDoc.contentMd,
          version: 1,
          effectiveDate: defaultDoc.effectiveDate,
          updatedAt: defaultDoc.updatedAt,
          updatedBy: defaultDoc.updatedBy,
        },
        history: new Map([
          [
            "1",
            {
              version: 1,
              contentMd: "완전히 다른 위변조 내용",
              effectiveDate: "2026-01-01",
              archivedAt: "2026-09-18T00:00:00Z",
              updatedBy: "other",
            },
          ],
        ]),
      });

      await expect(
        updateLegalDoc("privacy_policy", "# 새 버전 1234567890", "2026-10-01", "admin", 1)
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: expect.stringContaining("개정 이력이 현재 문서와 맞지 않습니다"),
      });
      expect(txCalls.docSet).toBe(0);
    });

    it("시행일 경쟁: A(2026-12-01)가 먼저 커밋된 뒤 B(2026-11-01, 같은 expectedVersion)는 CONFLICT", async () => {
      // A 커밋
      await updateLegalDoc("privacy_policy", "# 내용 A 1234567890", "2026-12-01", "adminA", 1);
      // B 시도 (expectedVersion 1)
      await expect(
        updateLegalDoc("privacy_policy", "# 내용 B 1234567890", "2026-11-01", "adminB", 1)
      ).rejects.toMatchObject({
        code: "CONFLICT",
      });
    });
  });

  describe("3. 서버 검증 (legal.ts update 라우터)", () => {
    it("{{COMPANY_NAME}}·{{company_name}}·{{ COMPANY_NAME }}·{{회사명}} 포함 → 거부", async () => {
      const caller = legalRouter.createCaller(presidentCtx);
      const placeholders = ["{{COMPANY_NAME}}", "{{company_name}}", "{{ COMPANY_NAME }}", "{{회사명}}"];

      for (const p of placeholders) {
        await expect(
          caller.update({
            docId: "privacy_policy",
            contentMd: `# 유효한 제목입니다 ${p}`,
            effectiveDate: "2026-10-01",
            expectedVersion: 1,
          })
        ).rejects.toMatchObject({
          code: "BAD_REQUEST",
          message: "본문에 채워지지 않은 {{…}} 항목이 남아 있습니다.",
        });
      }
      expect(txCalls.runTransaction).toBe(0);
    });

    it("공백 10칸 본문 → 거부", async () => {
      const caller = legalRouter.createCaller(presidentCtx);
      await expect(
        caller.update({
          docId: "privacy_policy",
          contentMd: "          ",
          effectiveDate: "2026-10-01",
          expectedVersion: 1,
        })
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
      expect(txCalls.runTransaction).toBe(0);
    });

    it('"2026-02-30"·"2026-13-01"·"2026-1-01" → 거부', async () => {
      const caller = legalRouter.createCaller(presidentCtx);
      const invalidDates = ["2026-02-30", "2026-13-01", "2026-1-01"];

      for (const d of invalidDates) {
        await expect(
          caller.update({
            docId: "privacy_policy",
            contentMd: "# 유효한 본문 내용 1234567890",
            effectiveDate: d,
            expectedVersion: 1,
          })
        ).rejects.toMatchObject({
          code: "BAD_REQUEST",
        });
      }
      expect(txCalls.runTransaction).toBe(0);
    });

    it('현재 2026-10-01 에 "2026-09-30" → 거부, "2026-10-01" → 통과', async () => {
      store.set("privacy_policy", {
        data: {
          title: "개인정보처리방침",
          contentMd: "# 현재 본문 1234567890",
          version: 1,
          effectiveDate: "2026-10-01",
          updatedAt: "2026-10-01T00:00:00Z",
          updatedBy: "admin",
        },
        history: new Map(),
      });

      const caller = legalRouter.createCaller(presidentCtx);

      // 2026-09-30 (이전 날짜) -> 거부
      await expect(
        caller.update({
          docId: "privacy_policy",
          contentMd: "# 새로운 개정 본문 1234567890",
          effectiveDate: "2026-09-30",
          expectedVersion: 1,
        })
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: expect.stringContaining("시행일은 현재 시행일(2026-10-01)보다 빠를 수 없습니다"),
      });

      // 2026-10-01 (같은 날짜) -> 통과
      const res = await caller.update({
        docId: "privacy_policy",
        contentMd: "# 새로운 개정 본문 1234567890",
        effectiveDate: "2026-10-01",
        expectedVersion: 1,
      });
      expect(res.success).toBe(true);
      expect(res.doc.version).toBe(2);
    });

    it("각 거부에서 runTransaction·createAuditLog 0회", async () => {
      const caller = legalRouter.createCaller(presidentCtx);
      txCalls.runTransaction = 0;
      txCalls.auditCreate = 0;

      await expect(
        caller.update({
          docId: "privacy_policy",
          contentMd: "     ",
          effectiveDate: "invalid-date",
          expectedVersion: 1,
        })
      ).rejects.toThrow();

      expect(txCalls.runTransaction).toBe(0);
      expect(txCalls.auditCreate).toBe(0);
    });
  });
});
