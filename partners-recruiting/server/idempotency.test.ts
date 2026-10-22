import { describe, expect, it, vi, beforeEach } from "vitest";
import { CONSULTATIONS, CONSULTATION_EVENTS, USERS } from "../shared/collections.js";

const AGENT_ATTENDANCES = "agentAttendances";
type MockDoc = { id: string; data: Record<string, unknown> };
const collections: Record<string, MockDoc[]> = {
  [USERS]: [
    { id: "user-1", data: { role: "agent", name: "상담원1" } },
    { id: "user-2", data: { role: "agent", name: "상담원2" } },
  ],
  [CONSULTATIONS]: [],
  [CONSULTATION_EVENTS]: [],
};

let autoId = 1;
const lookups = { attendances: 0, users: 0, count: 0 };

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      runTransaction: async (fn: (tx: any) => Promise<unknown>) => fn({ get: async (r: any) => r.get(), create: (r: any, d: Record<string, unknown>) => { void r.create(d); }, set: (r: any, d: Record<string, unknown>) => { void r.set(d); } }),
      collection: (colName: string) => {
        let filterField: string | null = null;
        let filterVal: unknown = null;

        const chain = {
          doc: (docId: string) => ({
            id: docId,
            get: async () => {
              const found = (collections[colName] ?? []).find((d) => d.id === docId);
              return { exists: Boolean(found), id: docId, data: () => found?.data };
            },
            create: async (data: Record<string, unknown>) => {
              if ((collections[colName] ?? []).some((d) => d.id === docId)) throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
              (collections[colName] ??= []).push({ id: docId, data: { ...data, id: docId } });
            },
            set: async (data: Record<string, unknown>) => {
              if (!collections[colName]) collections[colName] = [];
              const idx = collections[colName].findIndex((d) => d.id === docId);
              if (idx >= 0) collections[colName][idx].data = { ...data, id: docId };
              else collections[colName].push({ id: docId, data: { ...data, id: docId } });
            },
          }),
          where: (field: string, _op: string, val: unknown) => {
            filterField = field; filterVal = val;
            return chain;
          },
          limit: (_n: number) => chain,
          count: () => ({
            get: async () => {
              lookups.count++;
              let filtered = collections[colName] ?? [];
              if (filterField && filterVal !== null) {
                if (Array.isArray(filterVal)) filtered = filtered.filter((d) => (filterVal as unknown[]).includes(d.data[filterField as string]));
                else filtered = filtered.filter((d) => d.data[filterField as string] === filterVal);
              }
              return { data: () => ({ count: filtered.length }) };
            },
          }),
          get: async () => {
            if (colName === AGENT_ATTENDANCES) lookups.attendances++;
            if (colName === USERS) lookups.users++;
            let filtered = collections[colName] ?? [];
            if (filterField && filterVal !== null) {
              if (Array.isArray(filterVal)) filtered = filtered.filter((d) => (filterVal as unknown[]).includes(d.data[filterField as string]));
              else filtered = filtered.filter((d) => d.data[filterField as string] === filterVal);
            }
            return { empty: filtered.length === 0, size: filtered.length, docs: filtered.map((d) => ({ id: d.id, data: () => d.data })) };
          },
          add: async (data: Record<string, unknown>) => {
            const id = `doc-${autoId++}`;
            (collections[colName] ??= []).push({ id, data });
            return { id };
          },
        };
        return chain;
      },
    },
  };
});

import { createConsultation, getConsultationByIdempotencyKey } from "./db/core.js";

describe("Consultation Idempotency", () => {
  beforeEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = "test-sensitive-envelope-key-for-idempotency-testing-32bytes!";
    collections[CONSULTATIONS] = [];
    collections[CONSULTATION_EVENTS] = [];
    autoId = 1;
    lookups.attendances = 0;
    lookups.users = 0;
    lookups.count = 0;
  });

  it("creates consultation on first call with idempotencyKey", async () => {
    const key = "123e4567-e89b-12d3-a456-426614174000";
    const res1 = await createConsultation({
      name: "홍길동", phone: "010-1234-5678", preferredTime: "오후 3시~6시",
      preferredTimeSlot: "오후 4시~5시", preferredContactMethod: "문자 메시지", idempotencyKey: key,
    });
    expect(res1.id).toBe(key);
    expect(res1.name).toBe("홍길동");
    expect(res1.phone).toBe("010-1234-5678");
    expect(collections[CONSULTATIONS].length).toBe(1);
    expect(collections[CONSULTATION_EVENTS].length).toBe(2);
    const savedDoc = collections[CONSULTATIONS][0].data;
    expect(savedDoc.name).toMatch(/^enc:v1:/);
    expect(savedDoc.phone).toMatch(/^enc:v1:/);
  });

  it("returns existing consultation on second call with the same idempotencyKey without creating duplicates", async () => {
    const key = "123e4567-e89b-12d3-a456-426614174000";
    const input = {
      name: "홍길동", phone: "010-1234-5678", preferredTime: "오후 3시~6시",
      preferredTimeSlot: "오후 4시~5시", preferredContactMethod: "문자 메시지" as const, idempotencyKey: key,
    };
    const res1 = await createConsultation(input);
    const res2 = await createConsultation(input);
    expect(res2.id).toBe(res1.id);
    expect(res2.completionToken).toBe(res1.completionToken);
    expect(res2.customerToken).toBe(res1.customerToken);
    expect(res2.assignedToUserId).toBe(res1.assignedToUserId);
    expect(collections[CONSULTATIONS].length).toBe(1);
    expect(collections[CONSULTATION_EVENTS].length).toBe(2);
  });

  it("finds consultation by getConsultationByIdempotencyKey", async () => {
    const key = "987e6543-e21b-12d3-a456-426614174000";
    await createConsultation({
      name: "김철수", phone: "010-9876-5432", preferredTime: "오전 9시~12시",
      preferredTimeSlot: "오전 10시~11시", preferredContactMethod: "전화", idempotencyKey: key,
    });
    const savedDoc = collections[CONSULTATIONS][0].data;
    expect(savedDoc.name).toMatch(/^enc:v1:/);
    expect(savedDoc.phone).toMatch(/^enc:v1:/);
    const found = await getConsultationByIdempotencyKey(key);
    expect(found).toBeDefined();
    expect(found?.name).toBe("김철수");
    expect(found?.phone).toBe("010-9876-5432");
    expect(found?.idempotencyKey).toBe(key);
  });

  it("same idempotencyKey skips assignment lookups and returns isExisting: true", async () => {
    const key = "223e4567-e89b-12d3-a456-426614174001";
    const input = {
      name: "이순신", phone: "010-5555-6666", preferredTime: "오후 1시~3시",
      preferredTimeSlot: "오후 2시~3시", preferredContactMethod: "전화" as const, idempotencyKey: key,
    };
    const res1 = await createConsultation(input);
    expect((res1 as any).isExisting).toBe(false);
    expect(lookups.attendances).toBeGreaterThanOrEqual(1);
    expect(lookups.users).toBeGreaterThanOrEqual(1);
    expect(lookups.count).toBeGreaterThanOrEqual(1);

    lookups.attendances = 0;
    lookups.users = 0;
    lookups.count = 0;
    const res2 = await createConsultation(input);
    expect((res2 as any).isExisting).toBe(true);
    expect(lookups.attendances).toBe(0);
    expect(lookups.users).toBe(0);
    expect(lookups.count).toBe(0);
  });
});
