import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockGetAll, consultationStore, referralCodesStore } = vi.hoisted(() => ({
  mockGetAll: vi.fn(),
  consultationStore: new Map<string, any>(),
  referralCodesStore: new Map<string, any>(),
}));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    getAll: (...args: any[]) => mockGetAll(...args),
    collection: (name: string) => ({
      doc: (id: string) => ({
        id,
        path: `${name}/${id}`,
        get: vi.fn(async () => {
          if (name === "referralCodes") {
            const exists = referralCodesStore.has(id);
            return { exists, data: () => referralCodesStore.get(id) };
          }
          if (name === "consultationRequests") {
            const exists = consultationStore.has(id);
            return { exists, data: () => consultationStore.get(id) };
          }
          return { exists: false, data: () => undefined };
        }),
      }),
    }),
  },
}));

vi.mock("./collections.js", () => ({
  consultationDoc: (id: string) => ({ id, path: `consultationRequests/${id}` }),
}));

vi.mock("./leadCrypto.js", () => ({
  decryptLeadField: vi.fn((val: unknown, throwOnFail = true) => {
    if (typeof val !== "string") return "";
    if (val === "FAIL_CORRUPTED") {
      if (throwOnFail) throw new Error("복호화 실패");
      return "[복호화 오류]";
    }
    return val.startsWith("ENC:") ? val.slice(4) : val;
  }),
}));

import {
  resolveOwnerNames,
  resolveOwnerNameMap,
  resolvePartnerName,
} from "./referralOwnerName.js";
import { clearAllReadCache } from "./readCache.js";

beforeEach(() => {
  vi.clearAllMocks();
  clearAllReadCache();
  consultationStore.clear();
  referralCodesStore.clear();
  mockGetAll.mockImplementation(async (...refs: any[]) => {
    return refs.map((ref) => ({
      id: ref.id,
      exists: consultationStore.has(ref.id),
      data: () => consultationStore.get(ref.id),
    }));
  });
});

describe("referralOwnerName", () => {
  it("(1) resolveOwnerNames: 가린 이름 + 지원서 문서 있음 → 복호화된 실명으로 교체", async () => {
    consultationStore.set("c-1", { name: "ENC:장동건", branchId: "b1" });
    const codes = [{
      code: "C1",
      label: "강남지점 장**",
      ownerName: "장**",
      ownerConsultationId: "c-1",
    }];

    const res = await resolveOwnerNames(codes);
    expect(res).toHaveLength(1);
    expect(res[0].ownerName).toBe("장동건");
    expect(res[0].label).toBe("강남지점 장동건");
    expect(mockGetAll).toHaveBeenCalledTimes(1);
  });

  it("(2) resolveOwnerNames: 안 가린 이름 → getAll 미호출", async () => {
    const codes = [{
      code: "C2",
      label: "강남지점 홍길동",
      ownerName: "홍길동",
      ownerConsultationId: "c-2",
    }];

    const res = await resolveOwnerNames(codes);
    expect(res).toHaveLength(1);
    expect(res[0].ownerName).toBe("홍길동");
    expect(mockGetAll).not.toHaveBeenCalled();
  });

  it("(3) resolveOwnerNames: 지원서 문서 없음 → 가린 값 그대로 유지", async () => {
    const codes = [{
      code: "C3",
      label: "이**",
      ownerName: "이**",
      ownerConsultationId: "non-existent",
    }];

    const res = await resolveOwnerNames(codes);
    expect(res).toHaveLength(1);
    expect(res[0].ownerName).toBe("이**");
    expect(mockGetAll).toHaveBeenCalledTimes(1);
  });

  it("(4) resolveOwnerNames: 60초 캐시 검증", async () => {
    consultationStore.set("c-cached", { name: "ENC:조인성" });
    const codes = [{
      code: "C4",
      ownerName: "조**",
      ownerConsultationId: "c-cached",
    }];

    const res1 = await resolveOwnerNames(codes);
    expect(res1[0].ownerName).toBe("조인성");
    expect(mockGetAll).toHaveBeenCalledTimes(1);

    const res2 = await resolveOwnerNames(codes);
    expect(res2[0].ownerName).toBe("조인성");
    expect(mockGetAll).toHaveBeenCalledTimes(1);
  });

  it("(5) resolveOwnerNameMap: code -> 실명 맵 반환", async () => {
    consultationStore.set("c-map", { name: "ENC:정우성" });
    const codes = [
      { code: "C-MAP-1", ownerName: "정**", ownerConsultationId: "c-map" },
      { code: "C-MAP-2", ownerName: "강호동" },
    ];

    const map = await resolveOwnerNameMap(codes);
    expect(map.get("C-MAP-1")).toBe("정우성");
    expect(map.get("C-MAP-2")).toBe("강호동");
  });

  it("(6) resolvePartnerName: 단일 추천코드 실명 해석 및 fallback", async () => {
    consultationStore.set("c-single", { name: "ENC:송강호" });
    referralCodesStore.set("REF-SINGLE", {
      code: "REF-SINGLE",
      ownerName: "송**",
      ownerConsultationId: "c-single",
    });

    const name1 = await resolvePartnerName("REF-SINGLE");
    expect(name1).toBe("송강호");

    const nameUnknown = await resolvePartnerName("REF-NONE");
    expect(nameUnknown).toBe("파트너");

    const nameEmpty = await resolvePartnerName("");
    expect(nameEmpty).toBe("파트너");
  });
});
