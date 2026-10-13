import { describe, it, expect, vi, beforeEach } from "vitest";

let latest: any;
let history: any[];
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: () => ({
      doc: () => ({
        get: async () => ({ exists: true, data: () => latest }),
        collection: () => ({
          orderBy: () => ({ limit: () => ({ get: async () => ({ docs: history.map((h) => ({ data: () => h })) }) }) }),
        }),
      }),
    }),
  },
}));

import { getEffectiveLegalDoc } from "./db/legalDocs";

const doc = (version: number, effectiveDate: string) => ({ title: "t", contentMd: `c${version}`, version, effectiveDate, updatedAt: "x", updatedBy: "u" });
const hist = (version: number, effectiveDate: string) => ({ version, contentMd: `c${version}`, effectiveDate, archivedAt: "x", updatedBy: "u" });
const TODAY = "2026-10-13";

describe("getEffectiveLegalDoc", () => {
  beforeEach(() => { history = []; });

  it("최신 시행일 ≤ 오늘 → 최신 그대로, upcoming null", async () => {
    latest = doc(3, "2026-10-13");
    const r = await getEffectiveLegalDoc("privacy_policy", TODAY);
    expect(r.version).toBe(3);
    expect(r.upcoming).toBeNull();
  });

  it("최신 시행일 > 오늘 → 지난 날짜 v2 내용, upcoming 은 최신", async () => {
    latest = doc(3, "2026-11-01");
    history = [hist(2, "2026-09-01"), hist(1, "2026-01-01")];
    const r = await getEffectiveLegalDoc("privacy_policy", TODAY);
    expect(r.version).toBe(2);
    expect(r.contentMd).toBe("c2");
    expect(r.effectiveDate).toBe("2026-09-01");
    expect(r.upcoming).toEqual({ version: 3, effectiveDate: "2026-11-01", contentMd: "c3" });
  });

  it("history 에 미래 날짜 v3 가 있어도 건너뛰고 지난 날짜 중 최고 버전", async () => {
    latest = doc(4, "2026-12-01");
    history = [hist(3, "2026-11-01"), hist(2, "2026-09-01"), hist(1, "2026-01-01")];
    const r = await getEffectiveLegalDoc("privacy_policy", TODAY);
    expect(r.version).toBe(2);
    expect(r.upcoming?.version).toBe(4);
  });

  it("history 없음 → 최신 그대로", async () => {
    latest = doc(1, "2026-11-01");
    const r = await getEffectiveLegalDoc("privacy_policy", TODAY);
    expect(r.version).toBe(1);
    expect(r.upcoming).toBeNull();
  });
});
