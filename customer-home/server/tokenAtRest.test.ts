import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";

vi.mock("./db/admin.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue({ id: "audit-1" }),
  listUsers: vi.fn().mockResolvedValue([]),
}));

vi.mock("./_core/notifications.js", () => ({
  createOperatorNotification: vi.fn().mockResolvedValue({ id: "opnotif-1" }),
}));

vi.mock("./db/crmDispatcher.js", () => ({
  dispatchLeadSubmittedAutomations: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/partnerMessaging.js", () => ({
  queueLeadAutomations: vi.fn().mockResolvedValue({ createdCount: 0, skippedCount: 0 }),
}));

vi.mock("./db/notifications.js", () => ({
  createNotification: vi.fn().mockResolvedValue("notif-1"),
}));

const mockDocs: Record<string, any> = {};

function toFirestoreDocMock(obj: any): any {
  if (!obj || typeof obj !== "object") return obj;
  if (obj instanceof Date) return { toDate: () => obj, getTime: () => obj.getTime() };
  const res: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v instanceof Date) res[k] = { toDate: () => v, getTime: () => v.getTime() };
    else res[k] = v;
  }
  return res;
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) =>
      cb({
        get: async (ref: any) => ref.get(),
        set: (ref: any, val: any) => ref.set(val),
        update: (ref: any, val: any) => ref.update(val),
        create: (ref: any, val: any) => ref.create(val),
      })
    ),
    collection: (col: string) => {
      if (col === "consultationRequests") {
        return {
          doc: (id: string) => ({
            id,
            get: vi.fn().mockImplementation(async () => {
              const d = mockDocs[id];
              return { exists: !!d, id, data: () => d };
            }),
            set: vi.fn().mockImplementation((d: any) => {
              mockDocs[id] = { id, ...toFirestoreDocMock(d) };
            }),
            create: vi.fn().mockImplementation((d: any) => {
              if (mockDocs[id]) {
                const err: any = new Error("Document already exists");
                err.code = 6;
                throw err;
              }
              mockDocs[id] = { id, ...toFirestoreDocMock(d) };
            }),
            update: vi.fn().mockImplementation(async (p: any) => {
              if (mockDocs[id]) Object.assign(mockDocs[id], toFirestoreDocMock(p));
            }),
          }),
          where: (field: string, _op: string, val: any) => ({
            where: (field2: string, _op2: string, val2: any) => ({
              orderBy: () => ({
                limit: () => ({
                  get: vi.fn().mockImplementation(async () => ({ empty: true, docs: [] })),
                }),
              }),
              limit: () => ({
                get: vi.fn().mockImplementation(async () => {
                  const matched = Object.entries(mockDocs)
                    .filter(([, v]) => v[field] === val && v[field2] === val2)
                    .map(([k, v]) => ({ id: k, ref: { update: (p: any) => Object.assign(v, p) }, data: () => v }));
                  return { empty: matched.length === 0, docs: matched };
                }),
              }),
            }),
            orderBy: () => ({
              limit: (n: number) => ({
                get: vi.fn().mockImplementation(async () => {
                  const matched = Object.entries(mockDocs)
                    .filter(([, v]) => v[field] === val)
                    .slice(0, n)
                    .map(([k, v]) => ({ id: k, ref: { update: (p: any) => Object.assign(v, p) }, data: () => v }));
                  return { empty: matched.length === 0, docs: matched };
                }),
              }),
            }),
            limit: (n: number) => ({
              get: vi.fn().mockImplementation(async () => {
                const matched = Object.entries(mockDocs)
                  .filter(([, v]) => v[field] === val)
                  .slice(0, n)
                  .map(([k, v]) => ({ id: k, ref: { update: (p: any) => Object.assign(v, p) }, data: () => v }));
                return { empty: matched.length === 0, docs: matched };
              }),
            }),
          }),
        };
      }
      return {
        doc: (id: string) => ({
          get: vi.fn().mockImplementation(async () => ({ exists: false, data: () => null })),
          set: vi.fn().mockImplementation(async () => {}),
          create: vi.fn().mockImplementation(async () => {}),
          update: vi.fn().mockImplementation(async () => {}),
        }),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: vi.fn().mockImplementation(async () => ({ empty: true, docs: [] })),
        add: vi.fn().mockImplementation(async () => ({ id: "act-1" })),
      };
    },
  },
}));

import { firestore } from "./_core/firestore.js";
import { createConsultationAtomic } from "./db/autoAssign.js";
import { getConsultationRequestByPortalToken } from "./db/crm.js";
import { getAgentConsultationByToken, confirmAgentConsultation } from "./db/agentIntake.js";
import { getOperationsLead } from "./db/partnerLeads.js";
import { openLeadToken, sealLeadToken } from "./db/leadTokenSeal.js";
import { hashLeadToken } from "../shared/tokenHash.js";
import { consultationsRouter } from "./routers/consultations.js";
import { consultationPortalRouter } from "./routers/consultationPortal.ts";

describe("CH tokenAtRest", () => {
  const envSecret = "test-secret-key-12345678901234567890";
  let origSecret: string | undefined;

  beforeEach(() => {
    origSecret = process.env.SENSITIVE_ENVELOPE_KEY;
    process.env.SENSITIVE_ENVELOPE_KEY = envSecret;
  });

  afterEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = origSecret;
  });

  it("(a)-(c) stores enc:v1 tokens, returns raw tokens on create and re-request", async () => {
    const id = "123e4567-e89b-12d3-a456-426614174000";
    const phone = "01012345678";
    const rawConfToken = "confToken" + "123456789";

    const createRes = await createConsultationAtomic({
      idempotencyKey: id,
      name: "테스트",
      phone,
      confirmationToken: rawConfToken,
    });

    expect(createRes.id).toBe(id);
    const rawPortalToken = createRes.portalToken!;
    expect(rawPortalToken).toBeTruthy();

    await firestore.collection("consultationRequests").doc(id).update({
      assigneeId: "ag1",
    });
    const docSnap = await firestore.collection("consultationRequests").doc(id).get();
    const stored = docSnap.data()!;

    expect(stored.portalToken).not.toBe(rawPortalToken);
    expect(stored.portalToken.startsWith("enc:v1:")).toBe(true);
    expect(stored.portalTokenHash).toBe(hashLeadToken(rawPortalToken));

    expect(stored.confirmationToken).not.toBe(rawConfToken);
    expect(stored.confirmationToken.startsWith("enc:v1:")).toBe(true);
    expect(stored.confirmationTokenHash).toBe(hashLeadToken(rawConfToken));

    expect(openLeadToken(stored.portalToken)).toBe(rawPortalToken);
    expect(openLeadToken(stored.confirmationToken)).toBe(rawConfToken);

    // consultationsRouter create call test (c)
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" }, user: null } as any);
    const reReqRes = await caller.create({
      idempotencyKey: id,
      name: "테스트",
      phone,
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
      planJson: { productIds: ["p1"], monthlyTotal: 30000 },
      consent: true,
    } as any);
    expect(reReqRes.portalToken).toBe(rawPortalToken);

    // (i) hash mismatch on re-request
    await firestore.collection("consultationRequests").doc(id).update({
      portalTokenHash: "mismatched_hash_value",
    });
    const reReqBadHash = await caller.create({
      idempotencyKey: id,
      name: "테스트",
      phone,
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
      planJson: { productIds: ["p1"], monthlyTotal: 30000 },
      consent: true,
    } as any);
    expect(reReqBadHash.portalToken).toBe("");
  });

  it("해시 없는 옛 문서 재요청 → ''", async () => {
    const id = "123e4567-e89b-12d3-a456-426614174999";
    await firestore.collection("consultationRequests").doc(id).set({
      id,
      name: "옛고객",
      phone: sealLeadToken("01012345678"),
      portalToken: sealLeadToken("oldRawPortalToken123456789"),
      createdAt: new Date(),
    });
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" }, user: null } as any);
    const reReq = await caller.create({
      idempotencyKey: id,
      name: "옛고객",
      phone: "01012345678",
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
      planJson: { productIds: ["p1"], monthlyTotal: 30000 },
      consent: true,
    } as any);
    expect(reReq.portalToken).toBe("");
  });

  it("(d)-(f) portal lookup by token hash, reissue, and corrupted token handling", async () => {
    const id = "323e4567-e89b-12d3-a456-426614174000";
    const phone = "01012345679";
    const createRes = await createConsultationAtomic({
      idempotencyKey: id,
      name: "테스트2",
      phone,
    });
    await firestore.collection("consultationRequests").doc(id).update({
      branchId: "gangnam",
      assigneeId: "ag1",
    });
    const rawPortalToken = createRes.portalToken!;

    const retrieved = await getConsultationRequestByPortalToken(rawPortalToken);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.id).toBe(id);

    const oldPlainDocId = "old-plain-doc-" + "123456";
    await firestore.collection("consultationRequests").doc(oldPlainDocId).set({
      id: oldPlainDocId,
      portalToken: "plainPortalToken" + "123456",
      portalExpiresAt: new Date(Date.now() + 86400000),
      createdAt: new Date(),
    });
    const oldRetrieved = await getConsultationRequestByPortalToken("plainPortalToken" + "123456");
    expect(oldRetrieved).toBeNull();

    const portalCaller = consultationPortalRouter.createCaller({ req: { ip: "127.0.0.1" }, user: { role: "agent", openId: "ag1", branchId: "gangnam" } } as any);
    await portalCaller.reissueLink({ phone: "01012345679" });

    const reissueStatus = await portalCaller.getReissueStatus({ consultationId: id });
    expect(reissueStatus.hasReissueRequest).toBe(true);
    const newRawPortalToken = reissueStatus.newPortalToken!;
    expect(newRawPortalToken).toBeTruthy();

    const confirmRes = await portalCaller.confirmReissue({ consultationId: id });
    expect(confirmRes.portalToken).toBe(newRawPortalToken);

    const newRetrieved = await getConsultationRequestByPortalToken(newRawPortalToken);
    expect(newRetrieved?.id).toBe(id);

    await firestore.collection("consultationRequests").doc(id).update({
      portalToken: "enc:v1:bad:iv:data",
    });
    const badDocSnap = await firestore.collection("consultationRequests").doc(id).get();
    const badData = badDocSnap.data()!;
    expect(() => openLeadToken(badData.portalToken)).toThrow();
  });

  it("(g)-(i) agentIntake confirmation null sync, operations lead leak prevention, and hash mismatch", async () => {
    const agentIntakeDocId = "agent-intake-doc-" + "123456";
    const agentConfRaw = "agentConfRaw" + "123456";
    await firestore.collection("consultationRequests").doc(agentIntakeDocId).set({
      id: agentIntakeDocId,
      source: "agent",
      status: "agent_pending_confirmation",
      confirmationToken: sealLeadToken(agentConfRaw),
      confirmationTokenHash: hashLeadToken(agentConfRaw),
      createdAt: new Date(),
    });

    const agentLeadBefore = await getAgentConsultationByToken(agentConfRaw);
    expect(agentLeadBefore?.id).toBe(agentIntakeDocId);

    await confirmAgentConsultation(agentConfRaw, { privacyAgreed: true, termsAgreed: true });

    const confirmedDoc = (await firestore.collection("consultationRequests").doc(agentIntakeDocId).get()).data()!;
    expect(confirmedDoc.confirmationToken).toBeNull();
    expect(confirmedDoc.confirmationTokenHash).toBeNull();

    const agentLeadAfter = await getAgentConsultationByToken(agentConfRaw);
    expect(agentLeadAfter).toBeNull();

    const leakDocId = "leak-doc-id-" + "123456";
    const rawTok = "sampleTokenVal" + "123456";
    await firestore.collection("consultationRequests").doc(leakDocId).set({
      id: leakDocId,
      portalToken: sealLeadToken(rawTok),
      confirmationToken: sealLeadToken(rawTok),
      completionToken: sealLeadToken(rawTok),
      customerToken: sealLeadToken(rawTok),
      portalTokenHash: hashLeadToken(rawTok),
      confirmationTokenHash: hashLeadToken(rawTok),
      completionTokenHash: hashLeadToken(rawTok),
      customerTokenHash: hashLeadToken(rawTok),
      newPortalToken: sealLeadToken(rawTok),
      newPortalTokenHash: hashLeadToken(rawTok),
      portalUrl: "https://example.com/portal",
      createdAt: new Date(),
    });

    const opsLeadData = await getOperationsLead(leakDocId);
    expect(opsLeadData).not.toBeNull();
    const leadObj = opsLeadData!.lead;
    expect(leadObj.portalToken).toBeUndefined();
    expect(leadObj.confirmationToken).toBeUndefined();
    expect(leadObj.completionToken).toBeUndefined();
    expect(leadObj.customerToken).toBeUndefined();
    expect(leadObj.portalTokenHash).toBeUndefined();
    expect(leadObj.confirmationTokenHash).toBeUndefined();
    expect(leadObj.completionTokenHash).toBeUndefined();
    expect(leadObj.customerTokenHash).toBeUndefined();
    expect(leadObj.newPortalToken).toBeUndefined();
    expect(leadObj.newPortalTokenHash).toBeUndefined();
    expect(leadObj.portalUrl).toBeUndefined();

    const unsealedEmpty = openLeadToken("");
    expect(unsealedEmpty).toBe("");
  });
});
