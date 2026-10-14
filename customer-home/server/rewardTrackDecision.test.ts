import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  requestReward,
  approveReward,
  cancelReward,
} from "./db/rewardLedger.js";
import { toRewardItem } from "./db/rewardCompute.js";

const store: Record<string, Record<string, any>> = {};
let lastTxWrites: Array<{ type: string; path: string; data: any }> = [];

class StrictMockTx {
  private written = false;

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
    lastTxWrites.push({ type: "set", path: docRef._path, data });
    const [col, id] = docRef._path.split("/");
    store[col] = store[col] || {};
    store[col][id] = JSON.parse(JSON.stringify(data));
  }

  update(docRef: any, data: any) {
    this.written = true;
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

describe("rewardTrackDecision", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    lastTxWrites = [];
    store.settlements = {
      "2026-10": { status: "open" },
    };
  });

  it("(a) 웹 접수(referralCode 만) 신청 → 상담 rewardTrack 'referral'·rewardTrackRequested 'referral'", async () => {
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        referralCode: "REF123",
        customerName: "고객1",
      },
    };

    const res = await requestReward({
      consultationId: "lead1",
      contractNoRaw: "AB-123456",
      contractDate: "2026-10-01",
      actorId: "agent-1",
    });

    expect(res.rewardStatus).toBe("requested");
    const doc = store.consultationRequests.lead1;
    expect(doc.rewardTrack).toBe("referral");
    expect(doc.rewardTrackRequested).toBe("referral");
  });

  it("(b) requestedTrack contract + 이유 없음 → BAD_REQUEST·쓰기 0회", async () => {
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        referralCode: "REF123",
        customerName: "고객1",
      },
    };

    lastTxWrites = [];
    await expect(
      requestReward({
        consultationId: "lead1",
        contractNoRaw: "AB-123456",
        contractDate: "2026-10-01",
        actorId: "agent-1",
        requestedTrack: "contract",
      })
    ).rejects.toThrow("계약 보상을 요청하려면 이유를 5자 이상 적어 주세요");

    expect(lastTxWrites).toHaveLength(0);

    // 공백 4자 미만도 거절
    await expect(
      requestReward({
        consultationId: "lead1",
        contractNoRaw: "AB-123456",
        contractDate: "2026-10-01",
        actorId: "agent-1",
        requestedTrack: "contract",
        trackReason: "    이유    ", // 2자
      })
    ).rejects.toThrow("계약 보상을 요청하려면 이유를 5자 이상 적어 주세요");

    expect(lastTxWrites).toHaveLength(0);
  });

  it("(c) contract + 이유 → rewardTrackRequested 'contract', rewardTrack 여전히 'referral'", async () => {
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        referralCode: "REF123",
        customerName: "고객1",
      },
    };

    await requestReward({
      consultationId: "lead1",
      contractNoRaw: "AB-123456",
      contractDate: "2026-10-01",
      actorId: "agent-1",
      requestedTrack: "contract",
      trackReason: "회원이 직접 설명하고 계약까지 체결함",
    });

    const doc = store.consultationRequests.lead1;
    expect(doc.rewardStatus).toBe("requested");
    expect(doc.rewardTrack).toBe("referral");
    expect(doc.rewardTrackRequested).toBe("contract");
    expect(doc.rewardTrackReason).toBe("회원이 직접 설명하고 계약까지 체결함");
  });

  it("(d) 승인 track 'contract' → rewardTrack 'contract'·rewardTrackDecidedBy", async () => {
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        referralCode: "REF123",
        rewardStatus: "requested",
        rewardTrack: "referral",
        rewardTrackRequested: "contract",
        rewardContractMonth: "2026-10",
        rewardRequestedBy: "agent-1",
      },
    };

    const res = await approveReward({
      consultationId: "lead1",
      actorId: "mgr-1",
      actorRole: "manager",
      track: "contract",
    });

    expect(res.rewardStatus).toBe("approved");
    const doc = store.consultationRequests.lead1;
    expect(doc.rewardTrack).toBe("contract");
    expect(doc.rewardTrackDecidedBy).toBe("mgr-1");
  });

  it("(e) 계약 요청을 승인자가 'referral' 로 승인 → referral", async () => {
    store.consultationRequests = {
      lead2: {
        leadStage: "installed",
        referralCode: "REF456",
        rewardStatus: "requested",
        rewardTrack: "referral",
        rewardTrackRequested: "contract",
        rewardContractMonth: "2026-10",
        rewardRequestedBy: "agent-1",
      },
    };

    const res = await approveReward({
      consultationId: "lead2",
      actorId: "mgr-1",
      actorRole: "manager",
      track: "referral",
    });

    expect(res.rewardStatus).toBe("approved");
    const doc = store.consultationRequests.lead2;
    expect(doc.rewardTrack).toBe("referral");
    expect(doc.rewardTrackDecidedBy).toBe("mgr-1");
  });

  it("(f) void 뒤 재신청 → rewardTrack 이 다시 'referral' 에서 시작(이전 승인 갈래 무시)", async () => {
    store.consultationRequests = {
      lead1: {
        leadStage: "installed",
        referralCode: "REF123",
        rewardStatus: "approved",
        rewardTrack: "contract",
        rewardTrackRequested: "contract",
        rewardTrackDecidedBy: "mgr-1",
        rewardContractNoKey: "AB123456",
      },
    };
    store.rewardContractNos = {
      AB123456: { normalized: "AB123456", holderConsultationId: "lead1", status: "held" },
    };

    await cancelReward({
      consultationId: "lead1",
      actorId: "mgr-1",
      reason: "고객 변심 취소 처리",
    });

    expect(store.consultationRequests.lead1.rewardStatus).toBe("void");

    await requestReward({
      consultationId: "lead1",
      contractNoRaw: "CD789012",
      contractDate: "2026-10-02",
      actorId: "agent-2",
    });

    const doc = store.consultationRequests.lead1;
    expect(doc.rewardStatus).toBe("requested");
    expect(doc.rewardTrack).toBe("referral");
    expect(doc.rewardTrackRequested).toBe("referral");
    expect(doc.rewardTrackDecidedBy).toBeUndefined();
  });

  it("(g) toRewardItem(rewardCompute) 이 승인된 문서의 rewardTrack 을 그대로 씀", () => {
    const itemReferral = toRewardItem("c1", {
      rewardStatus: "approved",
      referralCode: "P1",
      rewardTrack: "referral",
      rewardContractNo: "AB123456",
      rewardContractDate: "2026-10-01",
      leadStage: "won",
    });
    expect(itemReferral?.track).toBe("referral");

    const itemContract = toRewardItem("c2", {
      rewardStatus: "approved",
      referralCode: "P1",
      rewardTrack: "contract",
      rewardContractNo: "XY987654",
      rewardContractDate: "2026-10-02",
      leadStage: "won",
    });
    expect(itemContract?.track).toBe("contract");
  });
});
