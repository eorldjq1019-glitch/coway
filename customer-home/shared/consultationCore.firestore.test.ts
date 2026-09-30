import { describe, expect, it, vi } from "vitest";
import { createConsultationCore } from "./consultationCore.js";

describe("consultationCore firestore create atomic path", () => {
  const baseInput = {
    idempotencyKey: "test-idemp-fire-001",
    name: "테스트고객",
    phone: "010-1234-5678",
    preferredContactMethod: "전화",
  };

  it("(a) 문서가 없고 create 성공 -> isExisting: false, create 1회, set 0회", async () => {
    const getSpy = vi.fn().mockResolvedValue({ exists: false, data: () => undefined });
    const createSpy = vi.fn().mockResolvedValue(undefined);
    const setSpy = vi.fn().mockImplementation(() => { throw new Error("set should not be called"); });
    const addSpy = vi.fn().mockResolvedValue({ id: "activity-1" });

    const mockFirestore = {
      collection: (_col: string) => ({
        doc: (_id: string) => ({
          get: getSpy,
          create: createSpy,
          set: setSpy,
        }),
        add: addSpy,
      }),
    };

    const res = await createConsultationCore(baseInput as any, { firestore: mockFirestore as any });
    expect(res.isExisting).toBe(false);
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(setSpy).toHaveBeenCalledTimes(0);
  });

  it("(b) create 경합 catch: create ALREADY_EXISTS -> docRef.get() 후 기존 토큰 반환", async () => {
    const getSpy = vi.fn()
      .mockResolvedValueOnce({ exists: false, data: () => undefined })
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ portalToken: "T1", completionToken: "C1", customerToken: "U1" }),
      });
    const createSpy = vi.fn().mockRejectedValue(Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 }));
    const setSpy = vi.fn().mockImplementation(() => { throw new Error("set should not be called"); });
    const addSpy = vi.fn().mockResolvedValue({ id: "activity-1" });

    const mockFirestore = {
      collection: (_col: string) => ({
        doc: (_id: string) => ({
          get: getSpy,
          create: createSpy,
          set: setSpy,
        }),
        add: addSpy,
      }),
    };

    const res = await createConsultationCore(baseInput as any, { firestore: mockFirestore as any });
    expect(res.isExisting).toBe(true);
    expect(res.portalToken).toBe("T1");
    expect(res.completionToken).toBe("C1");
    expect(res.customerToken).toBe("U1");
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(setSpy).toHaveBeenCalledTimes(0);
  });

  it("(c) create가 다른 오류(new Error('boom'))로 실패 -> 그대로 reject", async () => {
    const getSpy = vi.fn().mockResolvedValue({ exists: false, data: () => undefined });
    const createSpy = vi.fn().mockRejectedValue(new Error("boom"));
    const setSpy = vi.fn().mockImplementation(() => { throw new Error("set should not be called"); });
    const addSpy = vi.fn().mockResolvedValue({ id: "activity-1" });

    const mockFirestore = {
      collection: (_col: string) => ({
        doc: (_id: string) => ({
          get: getSpy,
          create: createSpy,
          set: setSpy,
        }),
        add: addSpy,
      }),
    };

    await expect(createConsultationCore(baseInput as any, { firestore: mockFirestore as any })).rejects.toThrow("boom");
    expect(createSpy).toHaveBeenCalledTimes(1);
  });

  it("(c2) create가 ALREADY_EXISTS 실패 후 다시 get()도 문서 없음 -> 원본 오류 reject", async () => {
    const getSpy = vi.fn()
      .mockResolvedValueOnce({ exists: false, data: () => undefined })
      .mockResolvedValueOnce({ exists: false, data: () => undefined });
    const createError = Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
    const createSpy = vi.fn().mockRejectedValue(createError);
    const setSpy = vi.fn().mockImplementation(() => { throw new Error("set should not be called"); });
    const addSpy = vi.fn().mockResolvedValue({ id: "activity-1" });

    const mockFirestore = {
      collection: (_col: string) => ({
        doc: (_id: string) => ({
          get: getSpy,
          create: createSpy,
          set: setSpy,
        }),
        add: addSpy,
      }),
    };

    await expect(createConsultationCore(baseInput as any, { firestore: mockFirestore as any })).rejects.toThrow("6 ALREADY_EXISTS");
  });

  it("(d) 처음 get이 이미 있음 -> create 0회, isExisting: true", async () => {
    const getSpy = vi.fn().mockResolvedValue({
      exists: true,
      data: () => ({ portalToken: "T0", completionToken: "C0", customerToken: "U0" }),
    });
    const createSpy = vi.fn().mockResolvedValue(undefined);
    const setSpy = vi.fn().mockImplementation(() => { throw new Error("set should not be called"); });
    const addSpy = vi.fn().mockResolvedValue({ id: "activity-1" });

    const mockFirestore = {
      collection: (_col: string) => ({
        doc: (_id: string) => ({
          get: getSpy,
          create: createSpy,
          set: setSpy,
        }),
        add: addSpy,
      }),
    };

    const res = await createConsultationCore(baseInput as any, { firestore: mockFirestore as any });
    expect(res.isExisting).toBe(true);
    expect(res.portalToken).toBe("T0");
    expect(createSpy).toHaveBeenCalledTimes(0);
    expect(setSpy).toHaveBeenCalledTimes(0);
  });
});
