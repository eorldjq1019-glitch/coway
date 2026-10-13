import { describe, expect, it, vi, beforeEach } from "vitest";

type Row = { assigneeId?: string; assignedToUserId?: string };
let rows: Row[] = [];
let commits = 0;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: () => ({
      where: (field: keyof Row, _op: string, val: string) => ({
        limit: (n: number) => ({
          get: async () => {
            const docs = rows.filter((r) => r[field] === val).slice(0, n).map((r) => ({ ref: r }));
            return { empty: docs.length === 0, docs };
          },
        }),
      }),
    }),
    batch: () => {
      const ops: Array<() => void> = [];
      return {
        update: (ref: Row, data: Record<string, unknown>) => { ops.push(() => Object.assign(ref, data)); },
        commit: async () => { commits++; ops.forEach((f) => f()); },
      };
    },
  },
}));

import { reassignLeads } from "./db/userMergeLeads.js";

describe("reassignLeads", () => {
  beforeEach(() => { commits = 0; });

  it("assigneeId 900건 + assignedToUserId 30건을 모두 이관한다", async () => {
    rows = [
      ...Array.from({ length: 900 }, () => ({ assigneeId: "drop" })),
      ...Array.from({ length: 30 }, () => ({ assignedToUserId: "drop" })),
    ];
    const n = await reassignLeads("drop", "keep");
    expect(n).toBe(930);
    expect(rows.some((r) => r.assigneeId === "drop" || r.assignedToUserId === "drop")).toBe(false);
    expect(rows.filter((r) => r.assigneeId === "keep")).toHaveLength(900);
    expect(rows.filter((r) => r.assignedToUserId === "keep")).toHaveLength(30);
    expect(commits).toBe(3 + 1);
  });

  it("0건이면 0 반환, commit 0회", async () => {
    rows = [{ assigneeId: "other" }];
    expect(await reassignLeads("drop", "keep")).toBe(0);
    expect(commits).toBe(0);
  });
});
