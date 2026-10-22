import { describe, it, expect, vi, beforeEach } from "vitest";
import { consultationInputSchema } from "./partnersSchemas.js";
import { PRIVACY_CONSENT_VERSION } from "../shared/privacyConsent.js";
import { CONSULTATIONS } from "../shared/collections.js";

const { store, mockFirestore } = vi.hoisted(() => {
  type MockDoc = { id: string; data: Record<string, any> };
  const store: Record<string, MockDoc[]> = {};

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
        create: async (data: Record<string, any>) => {
          if ((store[colName] ?? []).some((d) => d.id === docId)) {
            throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
          }
          (store[colName] ??= []).push({ id: docId, data: { ...data, id: docId } });
        },
      }),
      where: () => ({
        where: () => ({
          limit: () => ({
            get: async () => ({ empty: true, size: 0, docs: [] }),
          }),
        }),
        limit: () => ({
          get: async () => ({ empty: true, size: 0, docs: [] }),
        }),
      }),
    };
  }

  const mockFirestore = {
    collection: (col: string) => createCollectionMock(col),
    runTransaction: async (cb: any) => cb({ get: async () => ({ exists: false }), set: () => {}, update: () => {} }),
  };
  return { store, mockFirestore };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));

import { appRouter } from "./routers.js";

const baseInput = {
  name: "홍길동",
  phone: "010-1234-5678",
  preferredTime: "오전 9시~12시",
  preferredTimeSlot: "오전 9시~10시",
  preferredContactMethod: "전화" as const,
  consent: true as const,
  idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
};

describe("consultationInputSchema consentVersion validation", () => {
  beforeEach(() => {
    store[CONSULTATIONS] = [];
  });

  it("현재 버전 통과", () => {
    const res = consultationInputSchema.safeParse({
      ...baseInput,
      consentVersion: PRIVACY_CONSENT_VERSION,
    });
    expect(res.success).toBe(true);
  });

  it("'2020-01-01' 거부", () => {
    const res = consultationInputSchema.safeParse({
      ...baseInput,
      consentVersion: "2020-01-01",
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0]?.message).toBe("동의 문구가 갱신되었습니다. 새로고침 후 다시 신청해 주세요.");
    }
  });

  it("33자 거부", () => {
    const res = consultationInputSchema.safeParse({
      ...baseInput,
      consentVersion: "a".repeat(33),
    });
    expect(res.success).toBe(false);
  });

  it("누락 통과", () => {
    const res = consultationInputSchema.safeParse({
      ...baseInput,
      consentVersion: undefined,
    });
    expect(res.success).toBe(true);
  });

  it("공백만 통과(빈 값 취급)", () => {
    const res = consultationInputSchema.safeParse({
      ...baseInput,
      consentVersion: "   ",
    });
    expect(res.success).toBe(true);
  });

  it("거부 시 submitConsultation 이 저장 0회", async () => {
    const caller = appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await expect(
      caller.public.submitConsultation({
        ...baseInput,
        consentVersion: "2020-01-01",
      })
    ).rejects.toThrow();

    expect(store[CONSULTATIONS]?.length ?? 0).toBe(0);
  });
});
