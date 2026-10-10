import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";

const { store, mockFirestore } = vi.hoisted(() => {
  type MockDoc = { id: string; data: Record<string, any> };
  const store: Record<string, MockDoc[]> = {};
  let autoId = 1;

  function createCollectionMock(colName: string) {
    return {
      doc: (docId: string) => ({
        id: docId,
        get: async () => {
          const found = (store[colName] ?? []).find((d) => d.id === docId);
          return { exists: Boolean(found), id: docId, data: () => found?.data };
        },
        set: async (data: Record<string, any>, options?: { merge?: boolean }) => {
          if (!store[colName]) store[colName] = [];
          const idx = store[colName].findIndex((d) => d.id === docId);
          const item = { ...data, id: docId };
          if (item.createdAt && !(item.createdAt instanceof Date)) {
            item.createdAt = typeof item.createdAt.toDate === "function" ? item.createdAt.toDate() : new Date(item.createdAt);
          }
          if (idx >= 0 && options?.merge) Object.assign(store[colName][idx].data, item);
          else if (idx >= 0) store[colName][idx].data = item;
          else store[colName].push({ id: docId, data: item });
        },
        create: async (data: Record<string, any>) => {
          if ((store[colName] ?? []).some((d) => d.id === docId)) throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
          const item = { ...data, id: docId };
          if (item.createdAt && !(item.createdAt instanceof Date)) {
            item.createdAt = typeof item.createdAt.toDate === "function" ? item.createdAt.toDate() : new Date(item.createdAt);
          }
          if (!store[colName]) store[colName] = [];
          store[colName].push({ id: docId, data: item });
        },
        update: async (patch: Record<string, any>) => {
          const found = (store[colName] ?? []).find((d) => d.id === docId);
          if (found) Object.assign(found.data, patch);
        },
      }),
      where: (field: string, op: string, val: any) => {
        const createQuery = (fList: Array<[string, string, any]>) => {
          const run = () => {
            let res = store[colName] ?? [];
            for (const [f, o, v] of fList) {
              if (o === "==") res = res.filter((d) => d.data[f] === v);
              else if (o === "in" && Array.isArray(v)) res = res.filter((d) => v.includes(d.data[f]));
            }
            return res;
          };
          return {
            where: (f: string, o: string, v: any) => createQuery([...fList, [f, o, v]]),
            limit: (_n: number) => ({
              get: async () => {
                const docs = run();
                return { empty: docs.length === 0, size: docs.length, docs: docs.map((d) => ({ id: d.id, data: () => d.data })) };
              },
            }),
            count: () => ({ get: async () => ({ data: () => ({ count: run().length }) }) }),
            get: async () => {
              const docs = run();
              return { empty: docs.length === 0, size: docs.length, docs: docs.map((d) => ({ id: d.id, data: () => d.data })) };
            },
          };
        };
        return createQuery([[field, op, val]]);
      },
      orderBy: (_field: string, _dir?: string) => {
        const list = store[colName] ?? [];
        return {
          get: async () => ({
            empty: list.length === 0,
            size: list.length,
            docs: list.map((d) => ({ id: d.id, data: () => d.data })),
          }),
          limit: (n: number) => ({
            get: async () => {
              const limited = list.slice(0, n);
              return { empty: limited.length === 0, size: limited.length, docs: limited.map((d) => ({ id: d.id, data: () => d.data })) };
            },
          }),
        };
      },
      add: async (data: Record<string, any>) => {
        const id = `lead-doc-${autoId++}`;
        if (!store[colName]) store[colName] = [];
        store[colName].push({ id, data: { ...data, id } });
        return { id };
      },
    };
  }

  const mockFirestore = {
    collection: (colName: string) => createCollectionMock(colName),
    runTransaction: async (fn: (tx: any) => Promise<any>) => fn({
      get: async (ref: any) => ref.get(),
      create: (ref: any, data: Record<string, any>) => {
        const id = ref.id;
        const createdAt = data.createdAt ? (data.createdAt instanceof Date ? data.createdAt : typeof data.createdAt?.toDate === "function" ? data.createdAt.toDate() : new Date(data.createdAt)) : new Date();
        const item = { ...data, id, createdAt };
        const colName = ref.path ? ref.path.split("/")[0] : "consultationRequests";
        (store[colName] ??= []).push({ id, data: item });
      },
    }),
    getAll: async (...refs: Array<{ id: string }>) => {
      return refs.map((ref) => {
        const found = (store["users"] ?? []).find((u) => u.id === ref.id);
        return { id: ref.id, exists: Boolean(found), data: () => found?.data };
      });
    },
  };

  return { store, mockFirestore };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));
vi.mock("../../customer-home/server/_core/firestore.js", () => ({ firestore: mockFirestore }));

import { firestore } from "./_core/firestore.js";
import { createConsultation, getConsultationCompletion } from "./db/core.js";
import { getCustomerPortal } from "./db/operationsSurveys.js";
import { hashLeadToken } from "../../customer-home/shared/tokenHash.js";

describe("PR tokenAtRest", () => {
  const envSecret = "test-secret-key-12345678901234567890";
  let origSecret: string | undefined;

  beforeEach(() => {
    origSecret = process.env.SENSITIVE_ENVELOPE_KEY;
    process.env.SENSITIVE_ENVELOPE_KEY = envSecret;
  });

  afterEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = origSecret;
  });

  it("handles PR consultation tokens at rest", async () => {
    const id = "pr-token-test-" + "123456";
    const res = await createConsultation({
      name: "홍길동",
      phone: "010-1234-5678",
      preferredTime: "10:00",
      preferredContactMethod: "전화",
      idempotencyKey: id,
    });

    expect(res.id).toBe(id);
    const rawCompletionToken = res.completionToken!;
    const rawCustomerToken = res.customerToken!;

    expect(rawCompletionToken).toBeTruthy();
    expect(rawCustomerToken).toBeTruthy();

    const docSnap = await firestore.collection("consultationRequests").doc(id).get();
    const stored = docSnap.data()!;

    expect(stored.completionToken).not.toBe(rawCompletionToken);
    expect(stored.completionToken.startsWith("enc:v1:")).toBe(true);
    expect(stored.completionTokenHash).toBe(hashLeadToken(rawCompletionToken));

    expect(stored.customerToken).not.toBe(rawCustomerToken);
    expect(stored.customerToken.startsWith("enc:v1:")).toBe(true);
    expect(stored.customerTokenHash).toBe(hashLeadToken(rawCustomerToken));

    // getConsultationCompletion retrieves by raw completionToken
    const compData = await getConsultationCompletion(rawCompletionToken);
    expect(compData).not.toBeNull();
    expect(compData?.preferredTime).toBe("10:00");

    // getCustomerPortal retrieves by raw customerToken
    const portalData = await getCustomerPortal(rawCustomerToken);
    expect(portalData).not.toBeNull();
    expect(portalData?.lead.id).toBe(id);

    // Old plaintext document returns null
    const oldDocId = "old-pr-plain-" + "123456";
    await firestore.collection("consultationRequests").doc(oldDocId).set({
      id: oldDocId,
      completionToken: "plainCompToken" + "123456",
      customerToken: "plainCustToken" + "123456",
      createdAt: new Date(),
    });
    const oldComp = await getConsultationCompletion("plainCompToken" + "123456");
    expect(oldComp).toBeNull();
    const oldCust = await getCustomerPortal("plainCustToken" + "123456");
    expect(oldCust).toBeNull();

    // Re-request same idempotencyKey returns same raw tokens
    const reReq = await createConsultation({
      name: "홍길동",
      phone: "010-1234-5678",
      preferredTime: "10:00",
      preferredContactMethod: "전화",
      idempotencyKey: id,
    });
    expect(reReq.id).toBe(id);
    expect(reReq.completionToken).toBe(rawCompletionToken);
    expect(reReq.customerToken).toBe(rawCustomerToken);

    // Corrupted enc:v1 token returns empty string on re-request
    await firestore.collection("consultationRequests").doc(id).update({
      completionToken: "enc:v1:corrupted:token:data",
    });
    const reReqCorrupted = await createConsultation({
      name: "홍길동",
      phone: "010-1234-5678",
      preferredTime: "10:00",
      preferredContactMethod: "전화",
      idempotencyKey: id,
    });
    expect(reReqCorrupted.completionToken).toBe("");
  }, 15000);
});
