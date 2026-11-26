import { describe, it, expect, vi, beforeEach } from "vitest";
import { CONSULTATIONS, OPERATOR_NOTIFICATIONS, CONSULTATION_ACTIVITIES } from "../shared/collections.js";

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
          if (idx >= 0 && options?.merge) Object.assign(store[colName][idx].data, data);
          else if (idx >= 0) store[colName][idx].data = { ...data, id: docId };
          else store[colName].push({ id: docId, data: { ...data, id: docId } });
        },
        create: async (data: Record<string, any>) => { if ((store[colName] ?? []).some((d) => d.id === docId)) throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 }); (store[colName] ??= []).push({ id: docId, data: { ...data, id: docId } }); },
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
    runTransaction: async (fn: (tx: any) => Promise<any>) => fn({ get: async (ref: any) => ref.get(), create: (ref: any, data: Record<string, any>) => { void ref.create(data); } }),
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
import { appRouter } from "./routers.js";

describe("/v3 정수기 렌탈 랜딩 상담 (kind rental)", () => {
  beforeEach(() => {
    store[CONSULTATIONS] = [];
    store["users"] = [{ id: "agent-1", data: { id: "agent-1", name: "상담원", role: "agent" } }];
    store["referralCodes"] = [];
    store[OPERATOR_NOTIFICATIONS] = [];
    store[CONSULTATION_ACTIVITIES] = [];
    store["trackingEvents"] = [];
    store["consultationEvents"] = [];
  });

  const submit = (extra: Record<string, unknown>, key: string) =>
    appRouter.createCaller({ req: { ip: "127.0.0.2" } } as any).public.submitConsultation({
      name: "김렌탈", phone: "010-1111-2222", preferredTime: "빠른 연락 희망", preferredContactMethod: "전화",
      consent: true, marketingConsent: false, nightConsent: false, idempotencyKey: key, ...extra,
    } as any);

  it("고객 렌탈 상담(source home_tour)으로 저장하고 관심상품·메모를 관리자 접수 정보 칸에 넣는다", async () => {
    const result = await submit({ kind: "rental", interestCategories: ["정수기", "비데"], note: "[v3 정수기 랜딩] 저녁 통화" }, "323e4567-e89b-12d3-a456-426614174002");
    const doc = store[CONSULTATIONS].find((d) => d.id === result.id)?.data;
    expect(doc?.source).toBe("home_tour");
    expect(doc?.partnerApprovalStatus).toBeNull();
    expect(doc?.planJson).toMatchObject({ interestCategories: ["정수기", "비데"] });
    expect(doc?.contactPreference).toMatchObject({ mode: "call", channels: ["phone"], note: "[v3 정수기 랜딩] 저녁 통화" });
    expect(store[OPERATOR_NOTIFICATIONS][0].data).toMatchObject({ type: "lead_new", title: "새 렌탈 상담" });
  });

  it("kind 가 없으면 지금처럼 세컨드잡 지원(partner_application)", async () => {
    const result = await submit({}, "423e4567-e89b-12d3-a456-426614174003");
    const doc = store[CONSULTATIONS].find((d) => d.id === result.id)?.data;
    expect(doc?.source).toBe("partner_application");
    expect(doc?.planJson?.interestCategories).toBeUndefined();
    expect(store[OPERATOR_NOTIFICATIONS][0].data.title).toBe("새 세컨드잡 지원");
  });
});
