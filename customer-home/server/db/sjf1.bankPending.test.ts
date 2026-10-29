import { describe, it, expect, beforeEach, vi } from "vitest";

// In-memory Firestore & audit store mock
const docStore = new Map<string, any>();
const auditStore: any[] = [];

vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => {
        if (colName === "auditLogs") {
          return {
            doc: (docId?: string) => {
              const id = docId || `audit-${Math.random().toString(36).slice(2)}`;
              return {
                id,
                _col: "auditLogs",
              };
            },
          };
        }
        return {
          doc: (docId: string) => ({
            id: docId,
            _col: colName,
            get: async () => {
              const data = docStore.get(docId);
              return {
                exists: Boolean(data),
                id: docId,
                data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined),
              };
            },
            set: async (val: any, opts?: any) => {
              if (opts?.merge) {
                const prev = docStore.get(docId) || {};
                docStore.set(docId, { ...prev, ...val });
              } else {
                docStore.set(docId, val);
              }
            },
          }),
        };
      },
      runTransaction: async (updateFunction: (tx: any) => Promise<any>) => {
        const stagedWrites: Array<() => void> = [];
        let auditWritesInTx = 0;

        const tx = {
          get: async (ref: any) => {
            const data = docStore.get(ref.id);
            return {
              exists: Boolean(data),
              id: ref.id,
              data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined),
            };
          },
          set: (ref: any, val: any, opts?: any) => {
            if (ref._col === "auditLogs") {
              auditWritesInTx++;
              stagedWrites.push(() => {
                auditStore.push({ id: ref.id, ...val });
              });
              return;
            }
            stagedWrites.push(() => {
              if (opts?.merge) {
                const prev = docStore.get(ref.id) || {};
                docStore.set(ref.id, { ...prev, ...val });
              } else {
                docStore.set(ref.id, val);
              }
            });
          },
          update: (ref: any, val: any) => {
            if (ref._col === "auditLogs") {
              auditWritesInTx++;
              stagedWrites.push(() => {
                auditStore.push({ id: ref.id, ...val });
              });
              return;
            }
            stagedWrites.push(() => {
              const prev = docStore.get(ref.id) || {};
              docStore.set(ref.id, { ...prev, ...val });
            });
          },
          delete: (ref: any) => {
            stagedWrites.push(() => {
              docStore.delete(ref.id);
            });
          },
        };

        const result = await updateFunction(tx);
        for (const write of stagedWrites) {
          write();
        }
        return result;
      },
    },
  };
});

import {
  savePartnerBankAccount,
  getDecryptedBankAccountForExport,
  getPartnerBankAccountMasked,
  getPartnerBankAccountAdminView,
} from "./partnerBankAccounts.js";
import {
  approvePendingBankAccount,
  rejectPendingBankAccount,
  confirmLegacyBankAccount,
} from "./partnerBankApproval.js";

describe("PL-SJF1 bankPending & bankApproval DB logic", () => {
  const actor = {
    id: "president-01",
    name: "대표이사",
    role: "president",
    email: "ceo@coway.test",
  };

  beforeEach(() => {
    docStore.clear();
    auditStore.length = 0;
  });

  it("(a) 문서 없음에서 포털 저장 → 최상위 cipherText 없음, pending 만 생김 → getDecryptedBankAccountForExport 는 null", async () => {
    const res = await savePartnerBankAccount("partner-new", "국민은행", "12345678901234", "홍길동");
    expect(res.success).toBe(true);
    expect(res.bankName).toBe("국민은행");
    expect(res.maskedAccount).toBe("***-1234");
    expect((res as any).pending).toBe(true);

    const raw = docStore.get("partner-new");
    expect(raw).toBeDefined();
    expect(raw.cipherText).toBeUndefined();
    expect(raw.pending).toBeDefined();
    expect(raw.pending.bankName).toBe("국민은행");
    expect(raw.pending.maskedAccount).toBe("***-1234");
    expect(raw.pending.last4).toBe("1234");
    expect(raw.pending.requestId).toBeDefined();

    const exportData = await getDecryptedBankAccountForExport("partner-new");
    expect(exportData).toBeNull();
  });

  it("(b) active 있는 문서에서 포털 저장 → 최상위 active 필드 한 글자도 안 바뀜(저장 전후 깊은 비교), pending 만 바뀜 → export 는 옛 계좌", async () => {
    // 먼저 active 가 있는 legacy 문서 설정
    docStore.set("partner-legacy", {
      partnerId: "partner-legacy",
      bankName: "신한은행",
      cipherText: "enc:legacy-active",
      iv: "iv-legacy",
      authTag: "tag-legacy",
      last4: "5678",
      maskedAccount: "***-5678",
      accountHolder: "옛소유자",
      approvedAt: "2026-01-01T00:00:00.000Z",
      approvedBy: "prior-president",
    });

    const beforeSnap = JSON.parse(JSON.stringify(docStore.get("partner-legacy")));

    // 새 계좌 포털 저장
    await savePartnerBankAccount("partner-legacy", "국민은행", "12345678901234", "새소유자");

    const afterDoc = docStore.get("partner-legacy");
    // 최상위 active 필드 전후 비교
    expect(afterDoc.bankName).toBe(beforeSnap.bankName);
    expect(afterDoc.cipherText).toBe(beforeSnap.cipherText);
    expect(afterDoc.iv).toBe(beforeSnap.iv);
    expect(afterDoc.authTag).toBe(beforeSnap.authTag);
    expect(afterDoc.last4).toBe(beforeSnap.last4);
    expect(afterDoc.maskedAccount).toBe(beforeSnap.maskedAccount);
    expect(afterDoc.accountHolder).toBe(beforeSnap.accountHolder);
    expect(afterDoc.approvedAt).toBe(beforeSnap.approvedAt);
    expect(afterDoc.approvedBy).toBe(beforeSnap.approvedBy);

    // pending 만 새로 생김
    expect(afterDoc.pending).toBeDefined();
    expect(afterDoc.pending.bankName).toBe("국민은행");
    expect(afterDoc.pending.last4).toBe("1234");
  });

  it("(c) pending 있는 상태에서 다시 저장 → pending 이 새 값으로 교체(최상위 불변)", async () => {
    await savePartnerBankAccount("partner-rep", "신한은행", "11112222333344", "일번");
    const doc1 = JSON.parse(JSON.stringify(docStore.get("partner-rep")));
    const req1 = doc1.pending.requestId;

    await savePartnerBankAccount("partner-rep", "하나은행", "55556666777788", "이번");
    const doc2 = docStore.get("partner-rep");

    expect(doc2.pending.requestId).not.toBe(req1);
    expect(doc2.pending.bankName).toBe("하나은행");
    expect(doc2.pending.last4).toBe("7788");
    expect(doc2.cipherText).toBeUndefined();
  });

  it("(d) 승인 → 최상위가 pending 값으로 바뀌고 pending 삭제·approvedAt/approvedBy 기록, export 는 새 계좌", async () => {
    await savePartnerBankAccount("partner-app", "카카오뱅크", "3333012345678", "카카오인");
    const d0 = docStore.get("partner-app");
    const reqId = d0.pending.requestId;

    await approvePendingBankAccount("partner-app", reqId, actor);

    const dApproved = docStore.get("partner-app");
    expect(dApproved.pending).toBeNull();
    expect(dApproved.bankName).toBe("카카오뱅크");
    expect(dApproved.last4).toBe("5678");
    expect(dApproved.cipherText).toBeDefined();
    expect(dApproved.approvedAt).toBeDefined();
    expect(dApproved.approvedBy).toBe(actor.id);

    const exportData = await getDecryptedBankAccountForExport("partner-app");
    expect(exportData).not.toBeNull();
    expect(exportData?.bankName).toBe("카카오뱅크");
    expect(exportData?.accountHolder).toBe("카카오인");
  });

  it("(e) pending 없는데 승인·반려 → PRECONDITION_FAILED, 쓰기 0회(감사 문서 포함)", async () => {
    docStore.set("partner-nopending", {
      partnerId: "partner-nopending",
      bankName: "국민은행",
      cipherText: "enc",
      iv: "iv",
      authTag: "tag",
      last4: "1234",
    });

    const beforeDoc = JSON.stringify(docStore.get("partner-nopending"));

    await expect(
      approvePendingBankAccount("partner-nopending", "any-req-id", actor)
    ).rejects.toThrow("PRECONDITION_FAILED");

    expect(JSON.stringify(docStore.get("partner-nopending"))).toBe(beforeDoc);
    expect(auditStore.length).toBe(0);

    await expect(
      rejectPendingBankAccount("partner-nopending", "any-req-id", actor)
    ).rejects.toThrow("PRECONDITION_FAILED");

    expect(JSON.stringify(docStore.get("partner-nopending"))).toBe(beforeDoc);
    expect(auditStore.length).toBe(0);
  });

  it("(f) 반려 → pending 삭제, 최상위 불변, 감사 문서 1건", async () => {
    docStore.set("partner-rej", {
      partnerId: "partner-rej",
      bankName: "우리은행",
      cipherText: "active-enc",
      iv: "active-iv",
      authTag: "active-tag",
      last4: "9999",
      pending: {
        requestId: "req-rej-1",
        bankName: "토스뱅크",
        cipherText: "pending-enc",
        iv: "p-iv",
        authTag: "p-tag",
        last4: "0000",
        maskedAccount: "***-0000",
        requestedAt: new Date().toISOString(),
      },
    });

    await rejectPendingBankAccount("partner-rej", "req-rej-1", actor);

    const afterDoc = docStore.get("partner-rej");
    expect(afterDoc.pending).toBeNull();
    expect(afterDoc.bankName).toBe("우리은행");
    expect(afterDoc.last4).toBe("9999");
    expect(afterDoc.lastRejectedAt).toBeDefined();

    expect(auditStore.length).toBe(1);
    expect(auditStore[0].action).toBe("partner.bank_account_rejected");
    expect(auditStore[0].actorId).toBe(actor.id);
  });

  it("(g) 관리자가 요청 A 를 본 뒤 포털이 B 를 저장한 상황: 승인·반려 모두 입력 expectedRequestId(=A) ≠ 현재 pending.requestId(=B) → CONFLICT, 쓰기 0회·B 그대로", async () => {
    await savePartnerBankAccount("partner-conflict", "국민은행", "111111111111", "요청A");
    const reqA = docStore.get("partner-conflict").pending.requestId;

    await savePartnerBankAccount("partner-conflict", "신한은행", "222222222222", "요청B");
    const snapB = JSON.stringify(docStore.get("partner-conflict"));

    await expect(
      approvePendingBankAccount("partner-conflict", reqA, actor)
    ).rejects.toThrow("CONFLICT");

    expect(JSON.stringify(docStore.get("partner-conflict"))).toBe(snapB);
    expect(auditStore.length).toBe(0);

    await expect(
      rejectPendingBankAccount("partner-conflict", reqA, actor)
    ).rejects.toThrow("CONFLICT");

    expect(JSON.stringify(docStore.get("partner-conflict"))).toBe(snapB);
    expect(auditStore.length).toBe(0);
  });

  it("(h) 두 번 저장하면 requestId 가 서로 다르다", async () => {
    await savePartnerBankAccount("partner-diff", "국민은행", "111111111111", "일");
    const r1 = docStore.get("partner-diff").pending.requestId;

    await savePartnerBankAccount("partner-diff", "국민은행", "222222222222", "이");
    const r2 = docStore.get("partner-diff").pending.requestId;

    expect(r1).not.toBe(r2);
  });

  it("(i) 승인·반려·확인의 감사 문서가 같은 트랜잭션에서 쓰인다(목 트랜잭션의 set 호출에 auditLogs 문서가 포함, 트랜잭션 밖 auditLogs add 0회)", async () => {
    await savePartnerBankAccount("partner-tx", "하나은행", "333333333333", "삼");
    const reqId = docStore.get("partner-tx").pending.requestId;

    auditStore.length = 0;
    await approvePendingBankAccount("partner-tx", reqId, actor);

    expect(auditStore.length).toBe(1);
    expect(auditStore[0].action).toBe("partner.bank_account_approved");
    expect(auditStore[0].entityId).toBe("partner-tx");
  });

  it("(j) approvedAt 없는 기존 문서에 confirmLegacy → approvedAt/approvedBy 만 생기고 계좌 필드 불변", async () => {
    docStore.set("partner-leg-conf", {
      partnerId: "partner-leg-conf",
      bankName: "기업은행",
      cipherText: "enc-leg",
      iv: "iv-leg",
      authTag: "tag-leg",
      last4: "4321",
      maskedAccount: "***-4321",
      accountHolder: "기업인",
    });

    await confirmLegacyBankAccount("partner-leg-conf", actor);

    const doc = docStore.get("partner-leg-conf");
    expect(doc.approvedAt).toBeDefined();
    expect(doc.approvedBy).toBe(actor.id);
    expect(doc.bankName).toBe("기업은행");
    expect(doc.cipherText).toBe("enc-leg");
    expect(doc.last4).toBe("4321");
    expect(doc.accountHolder).toBe("기업인");

    expect(auditStore.length).toBe(1);
    expect(auditStore[0].action).toBe("partner.bank_account_legacy_confirmed");
  });

  it("(k) 승인 감사 afterJson 에 전체 계좌번호·cipherText 없음(maskedAccount·last4·requestId 만)", async () => {
    await savePartnerBankAccount("partner-audit-check", "농협은행", "12345678901234", "농협인");
    const reqId = docStore.get("partner-audit-check").pending.requestId;

    auditStore.length = 0;
    await approvePendingBankAccount("partner-audit-check", reqId, actor);

    expect(auditStore.length).toBe(1);
    const audit = auditStore[0];
    const after = audit.afterJson;
    expect(after.maskedAccount).toBe("***-1234");
    expect(after.last4).toBe("1234");
    expect(after.requestId).toBe(reqId);
    expect(after.cipherText).toBeUndefined();
    expect(after.accountNumber).toBeUndefined();
    expect(JSON.stringify(after)).not.toContain("12345678901234");
  });

  it("(l) confirmLegacy 선행 조건 = 트랜잭션 안에서 최상위 cipherText 있음 && pending 없음 && approvedAt 없음. pending 만 있는 첫 신청 문서·이미 승인된 문서·pending 있는 문서에 confirmLegacy → PRECONDITION_FAILED, 쓰기 0회(감사 포함) — 세 경우 각각 시험", async () => {
    // 1) pending 만 있는 첫 신청 문서
    await savePartnerBankAccount("p-first", "국민은행", "12345678901234", "첫신청");
    auditStore.length = 0;
    const snap1 = JSON.stringify(docStore.get("p-first"));
    await expect(confirmLegacyBankAccount("p-first", actor)).rejects.toThrow("PRECONDITION_FAILED");
    expect(JSON.stringify(docStore.get("p-first"))).toBe(snap1);
    expect(auditStore.length).toBe(0);

    // 2) 이미 승인된 문서
    docStore.set("p-already-approved", {
      partnerId: "p-already-approved",
      bankName: "국민은행",
      cipherText: "enc",
      iv: "iv",
      authTag: "tag",
      last4: "1234",
      approvedAt: "2026-05-01T00:00:00.000Z",
    });
    const snap2 = JSON.stringify(docStore.get("p-already-approved"));
    await expect(confirmLegacyBankAccount("p-already-approved", actor)).rejects.toThrow("PRECONDITION_FAILED");
    expect(JSON.stringify(docStore.get("p-already-approved"))).toBe(snap2);
    expect(auditStore.length).toBe(0);

    // 3) pending 있는 문서
    docStore.set("p-with-pending", {
      partnerId: "p-with-pending",
      bankName: "국민은행",
      cipherText: "enc",
      iv: "iv",
      authTag: "tag",
      last4: "1234",
      pending: { requestId: "r", bankName: "국민은행" },
    });
    const snap3 = JSON.stringify(docStore.get("p-with-pending"));
    await expect(confirmLegacyBankAccount("p-with-pending", actor)).rejects.toThrow("PRECONDITION_FAILED");
    expect(JSON.stringify(docStore.get("p-with-pending"))).toBe(snap3);
    expect(auditStore.length).toBe(0);
  });
});
