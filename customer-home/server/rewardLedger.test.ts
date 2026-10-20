import { describe, it, expect, beforeEach, vi } from "vitest";
import { FieldValue } from "firebase-admin/firestore";
import {
  REWARD_ELIGIBLE_STAGES,
  deriveRewardTrack,
  resolvePayableMonth,
  requestReward,
  approveReward,
  rejectReward,
  cancelReward,
} from "./db/rewardLedger.js";
import { contractNoKey } from "../shared/rewardContractNo.js";
import { TRPCError } from "@trpc/server";
import { toRewardItem } from "./db/rewardCompute.js";

const store: Record<string, Record<string, any>> = {};
let lastTxWrites: Array<{ type: string; path: string; data: any }> = [];

class StrictMockTx {
  private written = false;
  writes: Array<{ type: string; path: string; data: any }> = [];

  async get(docRef: any) {
    if (this.written) {
      throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
    }
    const [col, id] = docRef._path.split("/");
    const exists = Boolean(store[col]?.[id]);
    return {
      exists,
      id,
      data: () => (exists ? JSON.parse(JSON.stringify(store[col][id])) : undefined),
    };
  }

  set(docRef: any, data: any) {
    this.written = true;
    this.writes.push({ type: "set", path: docRef._path, data });
    lastTxWrites.push({ type: "set", path: docRef._path, data });
    const [col, id] = docRef._path.split("/");
    store[col] = store[col] || {};
    store[col][id] = JSON.parse(JSON.stringify(data));
  }

  update(docRef: any, data: any) {
    this.written = true;
    this.writes.push({ type: "update", path: docRef._path, data });
    lastTxWrites.push({ type: "update", path: docRef._path, data });
    const [col, id] = docRef._path.split("/");
    store[col] = store[col] || {};
    const existing = store[col][id] || {};
    const updated = { ...existing };
    for (const [k, v] of Object.entries(data)) {
      if (
        v &&
        typeof v === "object" &&
        ((v as any).methodName === "FieldValue.delete" || (v as any).constructor?.name === "DeleteTransform")
      ) {
        delete updated[k];
      } else {
        updated[k] = v;
      }
    }
    store[col][id] = JSON.parse(JSON.stringify(updated));
  }
}

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => ({
        doc: (docId: string) => ({
          _path: `${colName}/${docId}`,
          get: async () => {
            const exists = Boolean(store[colName]?.[docId]);
            return {
              exists,
              id: docId,
              data: () => (exists ? JSON.parse(JSON.stringify(store[colName][docId])) : undefined),
            };
          },
        }),
      }),
      runTransaction: async (cb: (tx: StrictMockTx) => Promise<any>) => {
        const tx = new StrictMockTx();
        return cb(tx);
      },
    },
  };
});

describe("rewardLedger", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    lastTxWrites = [];
  });

  it("(a) 신청 성공 → 계약번호 문서 held·상담 requested·contractMonth", async () => {
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        referralCode: "REF123",
        customerName: "홍길동",
      },
    };

    const res = await requestReward({
      consultationId: "lead1",
      contractNoRaw: "AB-123456",
      contractDate: "2026-10-01",
      actorId: "agent-1",
    });

    expect(res.rewardStatus).toBe("requested");
    const lead = store.consultationRequests.lead1;
    expect(lead.rewardStatus).toBe("requested");
    expect(lead.rewardTrack).toBe("referral");
    expect(lead.rewardContractNo).toBe("AB123456");
    expect(lead.rewardContractMonth).toBe("2026-10");
    expect(lead.rewardContractDate).toBe("2026-10-01");
    expect(lead.rewardRequestedBy).toBe("agent-1");

    const key = contractNoKey("AB123456");
    const contractDoc = store.rewardContractNos[key];
    expect(contractDoc).toBeDefined();
    expect(contractDoc.status).toBe("held");
    expect(contractDoc.holderConsultationId).toBe("lead1");
    expect(contractDoc.normalized).toBe("AB123456");
  });

  it("(b) 같은 번호(하이픈만 다름) 다른 상담 신청 → CONFLICT, 상담 update 0회", async () => {
    store.consultationRequests = {
      lead1: { leadStage: "installed", referralCode: "REF1", rewardStatus: "requested" },
      lead2: { leadStage: "installed", referralCode: "REF2" },
    };
    const key = contractNoKey("AB123456");
    store.rewardContractNos = {
      [key]: { normalized: "AB123456", holderConsultationId: "lead1", status: "held" },
    };

    lastTxWrites = [];
    await expect(
      requestReward({
        consultationId: "lead2",
        contractNoRaw: "AB--123456",
        contractDate: "2026-10-01",
        actorId: "agent-2",
      })
    ).rejects.toThrow("이미 다른 상담에 쓰인 계약번호입니다");

    expect(lastTxWrites.filter((w) => w.path === "consultationRequests/lead2")).toHaveLength(0);
  });

  it("(c) 반려 → 상담 void·번호 released → 같은 번호로 다른 상담 신청 성공", async () => {
    const key = contractNoKey("AB123456");
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        referralCode: "REF1",
        rewardStatus: "requested",
        rewardContractNoKey: key,
      },
      lead2: {
        leadStage: "installed",
        referralCode: "REF2",
      },
    };
    store.rewardContractNos = {
      [key]: { normalized: "AB123456", holderConsultationId: "lead1", status: "held" },
    };

    await rejectReward({
      consultationId: "lead1",
      actorId: "mgr-1",
      reason: "잘못된 계약번호입니다.",
    });

    expect(store.consultationRequests.lead1.rewardStatus).toBe("void");
    expect(store.consultationRequests.lead1.rewardVoidReason).toBe("잘못된 계약번호입니다.");
    expect(store.rewardContractNos[key].status).toBe("released");

    const res2 = await requestReward({
      consultationId: "lead2",
      contractNoRaw: "AB123456",
      contractDate: "2026-10-02",
      actorId: "agent-2",
    });
    expect(res2.rewardStatus).toBe("requested");
    expect(store.consultationRequests.lead2.rewardStatus).toBe("requested");
    expect(store.rewardContractNos[key].holderConsultationId).toBe("lead2");
    expect(store.rewardContractNos[key].status).toBe("held");
  });

  it("(d) 단계 'consulting' → PRECONDITION_FAILED·쓰기 0회", async () => {
    store.consultationRequests = {
      lead1: { leadStage: "consulting", referralCode: "REF1" },
    };
    lastTxWrites = [];
    await expect(
      requestReward({
        consultationId: "lead1",
        contractNoRaw: "AB123456",
        contractDate: "2026-10-01",
        actorId: "agent-1",
      })
    ).rejects.toThrow("계약 완료 이후 단계에서만 신청할 수 있습니다");
    expect(lastTxWrites).toHaveLength(0);
  });

  it("(e) 추천 코드 없음 → BAD_REQUEST", async () => {
    store.consultationRequests = {
      lead1: { leadStage: "installed" },
    };
    await expect(
      requestReward({
        consultationId: "lead1",
        contractNoRaw: "AB123456",
        contractDate: "2026-10-01",
        actorId: "agent-1",
      })
    ).rejects.toThrow("추천 코드가 없는 상담은 보상 대상이 아닙니다");
  });

  it("(f) 파트너 지원서 문서(source 'partner_application') → BAD_REQUEST", async () => {
    store.consultationRequests = {
      lead1: { leadStage: "installed", referralCode: "REF1", source: "partner_application" },
    };
    await expect(
      requestReward({
        consultationId: "lead1",
        contractNoRaw: "AB123456",
        contractDate: "2026-10-01",
        actorId: "agent-1",
      })
    ).rejects.toThrow("추천 코드가 없는 상담은 보상 대상이 아닙니다");
  });

  it("(g) 미래 날짜 → BAD_REQUEST", async () => {
    await expect(
      requestReward({
        consultationId: "lead1",
        contractNoRaw: "AB123456",
        contractDate: "2099-12-31",
        actorId: "agent-1",
      })
    ).rejects.toThrow("미래 날짜는 계약일로 입력할 수 없습니다.");
  });

  it("(h) 승인: 신청자 본인(role manager) → FORBIDDEN·쓰기 0회 / 신청자 본인 role president → 성공 / 다른 manager → 성공", async () => {
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        referralCode: "REF1",
        rewardStatus: "requested",
        rewardContractMonth: "2026-10",
        rewardRequestedBy: "mgr-same",
      },
    };
    store.settlements = {
      "2026-10": { status: "open" },
    };

    lastTxWrites = [];
    await expect(
      approveReward({
        consultationId: "lead1",
        actorId: "mgr-same",
        actorRole: "manager",
      })
    ).rejects.toThrow("신청한 사람은 승인할 수 없습니다");
    expect(lastTxWrites).toHaveLength(0);

    const presRes = await approveReward({
      consultationId: "lead1",
      actorId: "mgr-same",
      actorRole: "president",
    });
    expect(presRes.rewardStatus).toBe("approved");

    store.consultationRequests.lead1.rewardStatus = "requested";
    const otherRes = await approveReward({
      consultationId: "lead1",
      actorId: "mgr-other",
      actorRole: "branch_manager",
    });
    expect(otherRes.rewardStatus).toBe("approved");
  });

  it("(i) resolvePayableMonth: 계약 달 열림 → 계약 달 / 계약 달 closed → 이번 달 / 계약 달·이번 달 confirmed → 다음 달 / 셋 다 마감 → PRECONDITION_FAILED", () => {
    const cMonth = "2026-08";
    const nMonth = "2026-10";

    expect(resolvePayableMonth(cMonth, nMonth, { "2026-08": "open" })).toBe("2026-08");
    expect(resolvePayableMonth(cMonth, nMonth, { "2026-08": "closed", "2026-10": "open" })).toBe("2026-10");
    expect(
      resolvePayableMonth(cMonth, nMonth, { "2026-08": "confirmed", "2026-10": "confirmed", "2026-11": "open" })
    ).toBe("2026-11");
    expect(() =>
      resolvePayableMonth(cMonth, nMonth, {
        "2026-08": "closed",
        "2026-10": "closed",
        "2026-11": "closed",
      })
    ).toThrow("정산이 열린 달이 없습니다");
  });

  it("(j) 승인 시 이미 approved → CONFLICT", async () => {
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        rewardStatus: "approved",
      },
    };
    await expect(
      approveReward({
        consultationId: "lead1",
        actorId: "mgr-1",
        actorRole: "manager",
      })
    ).rejects.toThrow("승인 대기 상태가 아닙니다");
  });

  it("(k) cancelReward 가 confirmed 상태 → CONFLICT·쓰기 0회", async () => {
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        rewardStatus: "confirmed",
      },
    };
    lastTxWrites = [];
    await expect(
      cancelReward({
        consultationId: "lead1",
        actorId: "mgr-1",
        reason: "취소 요청 사유",
      })
    ).rejects.toThrow("이 상태에서는 처리할 수 없습니다");
    expect(lastTxWrites).toHaveLength(0);
  });

  it("(l) 엄격 목 자체 검사: 쓰기 뒤 tx.get 하면 던지는지 1건", async () => {
    const { firestore } = await import("./_core/firestore.js");
    await expect(
      firestore.runTransaction(async (tx) => {
        const dummyRef = firestore.collection("test").doc("doc1");
        tx.set(dummyRef as any, { a: 1 });
        await tx.get(dummyRef as any);
      })
    ).rejects.toThrow("StrictTxViolation: Read after write is forbidden in transaction");
  });

  it("(m) DEF1: contract-sent·install-scheduled·submitted-to-hq 등 7대 단계 보상 신청 가능", async () => {
    for (const stage of ["contract-sent", "install-scheduled", "submitted-to-hq", "hq-review"]) {
      expect((REWARD_ELIGIBLE_STAGES as readonly string[]).includes(stage)).toBe(true);
      store.consultationRequests = {
        leadX: { leadStage: stage, referralCode: "REF123", customerName: "홍길동" },
      };
      const res = await requestReward({
        consultationId: "leadX",
        contractNoRaw: "CW" + stage.replace(/[^a-zA-Z0-9]/g, "") + "123",
        contractDate: "2026-10-01",
        actorId: "agent-1",
      });
      expect(res.rewardStatus).toBe("requested");
    }
  });

  it("(n) not_started 상태에서 계약(contract)·소개(referral) 승인 시 rewardPricingMode: 'legacy' 기록", async () => {
    store.consultationRequests = {
      leadContract: { leadStage: "installed", rewardStatus: "requested", rewardContractMonth: "2026-10", rewardTrackRequested: "contract" },
      leadReferral: { leadStage: "installed", rewardStatus: "requested", rewardContractMonth: "2026-10", rewardTrackRequested: "referral" },
    };
    store.settlements = { "2026-10": { status: "open" } };
    await approveReward({ consultationId: "leadContract", actorId: "president-1", actorRole: "president" });
    expect(store.consultationRequests.leadContract.rewardStatus).toBe("approved");
    expect(store.consultationRequests.leadContract.rewardPricingMode).toBe("legacy");
    await approveReward({ consultationId: "leadReferral", actorId: "president-1", actorRole: "president" });
    expect(store.consultationRequests.leadReferral.rewardStatus).toBe("approved");
    expect(store.consultationRequests.leadReferral.rewardPricingMode).toBe("legacy");
  });

  it("(o) void 후 rewardPricingMode 필드 삭제, 재승인 시 다시 'legacy'", async () => {
    store.consultationRequests = {
      lead1: { leadStage: "installed", rewardStatus: "approved", rewardContractNoKey: "CW123456", rewardPricingMode: "legacy" },
    };
    store.rewardContractNos = { CW123456: { holderConsultationId: "lead1", status: "held" } };
    store.settlements = { "2026-10": { status: "open" } };
    await cancelReward({ consultationId: "lead1", actorId: "mgr-1", reason: "취소 후 재신청" });
    expect(store.consultationRequests.lead1.rewardStatus).toBe("void");
    expect(store.consultationRequests.lead1.rewardPricingMode).toBeUndefined();
    store.consultationRequests.lead1.referralCode = "REF123";
    await requestReward({ consultationId: "lead1", contractNoRaw: "CW123456", contractDate: "2026-10-01", actorId: "agent-1" });
    expect(store.consultationRequests.lead1.rewardStatus).toBe("requested");
    expect(store.consultationRequests.lead1.rewardPricingMode).toBeUndefined();
    await approveReward({ consultationId: "lead1", actorId: "mgr-1", actorRole: "manager" });
    expect(store.consultationRequests.lead1.rewardStatus).toBe("approved");
    expect(store.consultationRequests.lead1.rewardPricingMode).toBe("legacy");
  });

  it("(p) 기존 금액 계산 결과 불변(대표 fixture 하나로 toRewardItem 전후 동일)", () => {
    const fixtureBefore = { rewardStatus: "approved", referralCode: "COWAY001", rewardTrack: "contract", rewardContractNo: "CW-998877", rewardContractDate: "2026-10-15", leadStage: "installed" };
    const fixtureAfter = { ...fixtureBefore, rewardPricingMode: "legacy" };
    const itemBefore = toRewardItem("lead-calc", fixtureBefore);
    const itemAfter = toRewardItem("lead-calc", fixtureAfter);
    expect(itemBefore).toEqual(itemAfter);
  });

  it("(q1) 정책 product_category 강제 시 quoteRevision 불일치 -> CONFLICT 및 쓰기 0회", async () => {
    store.siteSettings = {
      settlement_pricing_policy: { settingValue: JSON.stringify({ versions: [{ version: 2, mode: "product_category", effectiveAt: "2026-01-01T00:00:00.000Z", setBy: "u1" }] }) },
      commission: { settingValue: JSON.stringify({ byCategory: { "정수기": 50000 }, perUnitKrw: 30000 }) },
    };
    store.products = { p1: { name: "아이콘 정수기", category: "정수기" } };
    store.consultationRequests = { lead1: { leadStage: "installed", rewardStatus: "requested", rewardContractMonth: "2026-10", quoteRevision: 3 } };
    store.settlements = { "2026-10": { status: "open" } };
    lastTxWrites = [];

    await expect(
      approveReward({
        consultationId: "lead1",
        actorId: "mgr-1",
        actorRole: "manager",
        track: "contract",
        quoteRevision: 2,
        contractItems: [{ productId: "p1", qty: 1 }],
      })
    ).rejects.toThrow("견적이 바뀌었습니다. 다시 확인해 주세요");

    expect(lastTxWrites).toHaveLength(0);
  });

  it("(q2) 정상 승인 시 rewardPricingSnapshot·rewardPricingMode: 'product_category' 기록 및 금액 고정", async () => {
    store.siteSettings = {
      settlement_pricing_policy: { settingValue: JSON.stringify({ versions: [{ version: 2, mode: "product_category", effectiveAt: "2026-01-01T00:00:00.000Z", setBy: "u1" }] }) },
      commission: { settingValue: JSON.stringify({ byCategory: { "정수기": 50000, "전기레인지": 260000 }, perUnitKrw: 30000 }) },
    };
    store.products = {
      p1: { name: "아이콘 정수기", category: "정수기" },
      p2: { name: "노블 인덕션", category: "인덕션" },
    };
    store.consultationRequests = { lead1: { leadStage: "installed", rewardStatus: "requested", rewardContractMonth: "2026-10", quoteRevision: 3 } };
    store.settlements = { "2026-10": { status: "open" } };
    lastTxWrites = [];

    const res = await approveReward({
      consultationId: "lead1",
      actorId: "mgr-1",
      actorRole: "manager",
      track: "contract",
      quoteRevision: 3,
      contractItems: [
        { productId: "p1", qty: 2 },
        { productId: "p2", qty: 1 },
      ],
    });

    expect(res.rewardStatus).toBe("approved");
    expect(res.pricingMode).toBe("product_category");
    const lead = store.consultationRequests.lead1;
    expect(lead.rewardStatus).toBe("approved");
    expect(lead.rewardPricingMode).toBe("product_category");
    expect(lead.rewardPricingSnapshot).toBeDefined();
    expect(lead.rewardPricingSnapshot.policyVersion).toBe(2);
    expect(lead.rewardPricingSnapshot.amount).toBe(360000);
    expect(lead.rewardPricingSnapshot.quoteRevision).toBe(3);
    expect(lead.rewardPricingSnapshot.items).toHaveLength(2);
    expect(lead.rewardPricingSnapshot.items[0]).toEqual({
      productId: "p1",
      name: "아이콘 정수기",
      category: "정수기",
      unitPrice: 50000,
      qty: 2,
    });
    expect(lead.rewardPricingSnapshot.items[1]).toEqual({
      productId: "p2",
      name: "노블 인덕션",
      category: "인덕션",
      unitPrice: 260000,
      qty: 1,
    });
  });

  it("(q3) void 후 스냅샷 삭제 및 재승인 재고정", async () => {
    store.siteSettings = {
      settlement_pricing_policy: { settingValue: JSON.stringify({ versions: [{ version: 2, mode: "product_category", effectiveAt: "2026-01-01T00:00:00.000Z", setBy: "u1" }] }) },
      commission: { settingValue: JSON.stringify({ byCategory: { "정수기": 50000 } }) },
    };
    store.products = { p1: { name: "아이콘 정수기", category: "정수기" } };
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        rewardStatus: "approved",
        rewardContractNoKey: "CW123456",
        rewardContractMonth: "2026-10",
        quoteRevision: 1,
        rewardPricingMode: "product_category",
        rewardPricingSnapshot: { amount: 50000 },
        rewardContractItems: [{ productId: "p1", qty: 1 }],
      },
    };
    store.rewardContractNos = { CW123456: { holderConsultationId: "lead1", status: "held" } };
    store.settlements = { "2026-10": { status: "open" } };

    await cancelReward({ consultationId: "lead1", actorId: "mgr-1", reason: "계약 취소" });
    const voided = store.consultationRequests.lead1;
    expect(voided.rewardStatus).toBe("void");
    expect(voided.rewardPricingMode).toBeUndefined();
    expect(voided.rewardPricingSnapshot).toBeUndefined();
    expect(voided.rewardContractItems).toBeUndefined();

    voided.referralCode = "REF123";
    await requestReward({ consultationId: "lead1", contractNoRaw: "CW123456", contractDate: "2026-10-01", actorId: "agent-1" });
    expect(voided.rewardPricingSnapshot).toBeUndefined();

    await approveReward({
      consultationId: "lead1",
      actorId: "mgr-1",
      actorRole: "manager",
      track: "contract",
      quoteRevision: 1,
      contractItems: [{ productId: "p1", qty: 1 }],
    });
    expect(store.consultationRequests.lead1.rewardStatus).toBe("approved");
    expect(store.consultationRequests.lead1.rewardPricingMode).toBe("product_category");
    expect(store.consultationRequests.lead1.rewardPricingSnapshot.amount).toBe(50000);
  });

  it("(q4) 정책 not_started 면 스냅샷 없음 + rewardContractItems 기록", async () => {
    store.siteSettings = {
      settlement_pricing_policy: { settingValue: JSON.stringify({ versions: [{ version: 1, mode: "not_started" }] }) },
    };
    store.products = { p1: { name: "아이콘 정수기", category: "정수기" } };
    store.consultationRequests = { lead1: { leadStage: "installed", rewardStatus: "requested", rewardContractMonth: "2026-10" } };
    store.settlements = { "2026-10": { status: "open" } };

    await approveReward({
      consultationId: "lead1",
      actorId: "mgr-1",
      actorRole: "manager",
      track: "contract",
      contractItems: [{ productId: "p1", qty: 2 }],
    });
    const lead = store.consultationRequests.lead1;
    expect(lead.rewardStatus).toBe("approved");
    expect(lead.rewardPricingMode).toBe("legacy");
    expect(lead.rewardPricingSnapshot).toBeUndefined();
    expect(lead.rewardContractItems).toEqual([{ productId: "p1", qty: 2 }]);
  });
});
