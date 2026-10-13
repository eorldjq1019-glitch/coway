import { describe, it, expect, vi, beforeEach } from "vitest";

const calls: string[] = [];
let snapState: { exists: boolean; data: () => Record<string, unknown> } = { exists: true, data: () => ({}) };
const tx = {
  get: vi.fn(async () => { calls.push("get"); return snapState; }),
  update: vi.fn(() => { calls.push("update"); }),
};

vi.mock("./_core/firestore.js", () => ({
  firestore: { runTransaction: async (fn: (t: typeof tx) => Promise<boolean>) => fn(tx) },
}));
vi.mock("./db/collections.js", () => ({
  CONSULTATIONS: "consultations",
  consultationDoc: (id: string) => ({ id }),
}));

import { markFirstContact } from "./db/firstContact.js";

describe("markFirstContact", () => {
  beforeEach(() => {
    calls.length = 0;
    tx.get.mockClear();
    tx.update.mockClear();
  });

  it("firstContactAt 없음 → 읽기 후 update 1회, true", async () => {
    snapState = { exists: true, data: () => ({}) };
    expect(await markFirstContact("c1", new Date("2026-10-13T00:00:00Z"))).toBe(true);
    expect(tx.update).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(["get", "update"]);
  });

  it("이미 있음 → update 0회, false", async () => {
    snapState = { exists: true, data: () => ({ firstContactAt: new Date() }) };
    expect(await markFirstContact("c1")).toBe(false);
    expect(tx.update).not.toHaveBeenCalled();
  });

  it("문서 없음 → update 0회, false", async () => {
    snapState = { exists: false, data: () => ({}) };
    expect(await markFirstContact("c1")).toBe(false);
    expect(tx.update).not.toHaveBeenCalled();
  });
});
