import { describe, expect, it, vi, beforeEach } from "vitest";

const del = vi.fn(async () => {});
let consultEmpty = true;

vi.mock("./_core/firestore.js", () => {
  const empty = { empty: true, size: 0, docs: [] };
  const query = (get: () => unknown) => ({ where: () => query(get), limit: () => query(get), get: async () => get() });
  return {
    firestore: {
      collection: vi.fn((name: string) => {
        if (name === "organizationUnits") {
          return { where: () => query(() => empty), doc: () => ({ delete: del }) };
        }
        if (name === "consultationRequests") {
          return { where: () => query(() => (consultEmpty ? empty : { empty: false, size: 1, docs: [{}] })) };
        }
        return { where: () => query(() => empty) };
      }),
    },
  };
});

import { deleteOrganizationUnit } from "./db/business.org.js";

describe("deleteOrganizationUnit 상담 연결 검사", () => {
  beforeEach(() => { del.mockClear(); });

  it("상담 1건 있음 → throw, delete 0회", async () => {
    consultEmpty = false;
    await expect(deleteOrganizationUnit("gangnam")).rejects.toThrow("상담이 있어 삭제할 수 없습니다");
    expect(del).not.toHaveBeenCalled();
  });

  it("상담 없음 → delete 1회", async () => {
    consultEmpty = true;
    await deleteOrganizationUnit("gangnam");
    expect(del).toHaveBeenCalledTimes(1);
  });
});
