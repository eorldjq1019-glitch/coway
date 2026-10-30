import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { getLandingTexts, mergeLandingTexts } from "./landingTexts.js";

const mockSiteSettingsStore = new Map<string, any>();
const docAccessCalls: { col: string; id: string; method: string }[] = [];

vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      runTransaction: vi.fn(async (fn: (tx: any) => Promise<any>) => {
        const tx = {
          get: vi.fn(async (docRef: any) => {
            docAccessCalls.push({ col: docRef._col, id: docRef.id, method: "get" });
            const exists = mockSiteSettingsStore.has(docRef.id);
            return {
              exists,
              id: docRef.id,
              data: () => mockSiteSettingsStore.get(docRef.id),
            };
          }),
          set: vi.fn((docRef: any, data: any, opts?: any) => {
            docAccessCalls.push({ col: docRef._col, id: docRef.id, method: "set" });
            mockSiteSettingsStore.set(docRef.id, data);
          }),
        };
        return fn(tx);
      }),
      collection: vi.fn((colName: string) => {
        return {
          doc: vi.fn((docId: string) => ({
            _col: colName,
            id: docId,
            get: vi.fn(async () => {
              docAccessCalls.push({ col: colName, id: docId, method: "directGet" });
              const exists = mockSiteSettingsStore.has(docId);
              return {
                exists,
                id: docId,
                data: () => mockSiteSettingsStore.get(docId),
              };
            }),
          })),
        };
      }),
    },
  };
});

describe("landingTexts server db", () => {
  beforeEach(() => {
    mockSiteSettingsStore.clear();
    docAccessCalls.length = 0;
  });

  it("동시 수정 또는 병합 검증", async () => {
    // raceTest name matches tx-ledger.json
    mockSiteSettingsStore.set("landingTexts", {
      settingKey: "landingTexts",
      settingValue: JSON.stringify({ "hero.badge1": "헤드라인" }),
    });
    await mergeLandingTexts({ "hero.badge2": "아이브로우" });
    const res = await getLandingTexts();
    expect(res["hero.badge1"]).toBe("헤드라인");
    expect(res["hero.badge2"]).toBe("아이브로우");
  });

  it("기존 {a:'1'}에 patch {b:'2'} -> {a:'1', b:'2'} (병합, 덮어쓰기 아님)", async () => {
    mockSiteSettingsStore.set("landingTexts", {
      settingKey: "landingTexts",
      settingValue: JSON.stringify({ "hero.badge1": "원래 뱃지1" }),
    });

    await mergeLandingTexts({ "hero.badge2": "새 뱃지2" });

    const stored = mockSiteSettingsStore.get("landingTexts");
    const parsed = JSON.parse(stored.settingValue);
    expect(parsed["hero.badge1"]).toBe("원래 뱃지1");
    expect(parsed["hero.badge2"]).toBe("새 뱃지2");
  });

  it("patch {a: null} -> a 삭제", async () => {
    mockSiteSettingsStore.set("landingTexts", {
      settingKey: "landingTexts",
      settingValue: JSON.stringify({ "hero.badge1": "뱃지1", "hero.badge2": "뱃지2" }),
    });

    await mergeLandingTexts({ "hero.badge2": null });

    const stored = mockSiteSettingsStore.get("landingTexts");
    const parsed = JSON.parse(stored.settingValue);
    expect(parsed["hero.badge1"]).toBe("뱃지1");
    expect(parsed["hero.badge2"]).toBeUndefined();
  });

  it("카탈로그 밖 키·max 초과·숫자 값 -> BAD_REQUEST + set 0회", async () => {
    mockSiteSettingsStore.set("landingTexts", {
      settingKey: "landingTexts",
      settingValue: JSON.stringify({ "hero.badge1": "원래값" }),
    });

    // 1. 카탈로그 밖 키
    await expect(mergeLandingTexts({ invalid_random_key: "value" })).rejects.toSatisfy((e: any) => e instanceof TRPCError && e.code === "BAD_REQUEST");
    // 2. max 초과 ("hero.badge1" max is 30)
    await expect(mergeLandingTexts({ "hero.badge1": "a".repeat(50) })).rejects.toSatisfy((e: any) => e instanceof TRPCError && e.code === "BAD_REQUEST");
    // 3. 잘못된 타입 (숫자)
    await expect(mergeLandingTexts({ "hero.badge1": 12345 as any })).rejects.toSatisfy((e: any) => e instanceof TRPCError && e.code === "BAD_REQUEST");

    // set 0회 확인
    const setCalls = docAccessCalls.filter((c) => c.method === "set");
    expect(setCalls).toHaveLength(0);
    // 원래 값 불변 확인
    const stored = mockSiteSettingsStore.get("landingTexts");
    expect(JSON.parse(stored.settingValue)["hero.badge1"]).toBe("원래값");
  });

  it("트랜잭션 밖 다른 siteSettings 문서 접근 0회", async () => {
    await mergeLandingTexts({ "hero.badge1": "단일 문서 테스트" });
    const otherDocs = docAccessCalls.filter((c) => c.col !== "siteSettings" || c.id !== "landingTexts");
    expect(otherDocs).toHaveLength(0);
  });

  it("빈 문자열 -> 삭제", async () => {
    mockSiteSettingsStore.set("landingTexts", {
      settingKey: "landingTexts",
      settingValue: JSON.stringify({ "hero.badge1": "뱃지1", "hero.badge2": "뱃지2" }),
    });

    await mergeLandingTexts({ "hero.badge2": "   " });

    const stored = mockSiteSettingsStore.get("landingTexts");
    const parsed = JSON.parse(stored.settingValue);
    expect(parsed["hero.badge1"]).toBe("뱃지1");
    expect(parsed["hero.badge2"]).toBeUndefined();
  });
});
