import { describe, expect, it, vi } from "vitest";
import { getInactivePartners } from "./db/partnerAnalytics.js";

const DAY = 24 * 60 * 60 * 1000;
const ago = (d: number) => new Date(Date.now() - d * DAY);

const codes = [
  { id: "A", code: "CODEA", label: "가", createdAt: ago(40), phone: "010-0000-0000" },
  { id: "B", code: "CODEB", label: "나", createdAt: ago(40), phone: "010-0000-0001" },
  { id: "C", code: "CODEC", label: "다", createdAt: ago(3) },
];
const usages = [{ referralCode: "CODEA", createdAt: ago(2) }];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      const rows = name === "referralUsages" ? usages : codes;
      return {
        where: vi.fn(() => ({
          limit: vi.fn(() => ({
            get: vi.fn(async () => ({
              docs: rows.map((r: any) => ({ id: r.id ?? "u", data: () => r })),
            })),
          })),
        })),
      };
    }),
  },
}));

describe("FX-MKT1: getInactivePartners", () => {
  it("최근 사용 없는 오래된 코드만 필요한 키로 반환한다", async () => {
    const res = await getInactivePartners(30);
    expect(res).toHaveLength(1);
    expect(res[0]).toEqual({ id: "B", label: "나", code: "CODEB", inactiveDays: 30 });
    expect(Object.keys(res[0]).sort()).toEqual(["code", "id", "inactiveDays", "label"]);
  });
});
