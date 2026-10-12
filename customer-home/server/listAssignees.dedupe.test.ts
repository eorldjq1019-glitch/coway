import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUsersStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      where: vi.fn(() => ({
        limit: vi.fn(() => ({
          get: vi.fn(async () => {
            if (colName !== "users") return { empty: true, docs: [] };
            const entries = Array.from(mockUsersStore.entries());
            const docs = entries.map(([id, data]) => ({
              id,
              data: () => data,
            }));
            return { empty: docs.length === 0, docs };
          }),
        })),
      })),
      limit: vi.fn(() => ({
        get: vi.fn(async () => {
          if (colName !== "users") return { empty: true, docs: [] };
          const entries = Array.from(mockUsersStore.entries());
          const docs = entries.map(([id, data]) => ({
            id,
            data: () => data,
          }));
          return { empty: docs.length === 0, docs };
        }),
      })),
    })),
  },
}));

import { listAssignees, listUsers } from "./db/admin.users.js";

describe("listAssignees openId deduplication", () => {
  beforeEach(() => {
    mockUsersStore.clear();
    listUsers.clearCache();
  });

  it("같은 openId 문서 2건(하나는 id===openId) + 다른 1건 → 결과 2건, 남은 건 id===openId 쪽 이름", async () => {
    mockUsersStore.set("doc_legacy_1", {
      id: "doc_legacy_1",
      openId: "qa_open_id",
      name: "QA 점검 계정 (레거시 문서)",
      role: "agent",
      email: "qa@example.com",
    });

    mockUsersStore.set("qa_open_id", {
      id: "qa_open_id",
      openId: "qa_open_id",
      name: "QA 점검 계정 (정상 문서)",
      role: "agent",
      email: "qa@example.com",
    });

    mockUsersStore.set("other_user_id", {
      id: "other_user_id",
      openId: "other_user_id",
      name: "일반 상담원",
      role: "agent",
      email: "other@example.com",
    });

    const result = await listAssignees();
    expect(result).toHaveLength(2);

    const qaAssignee = result.find((a) => a.openId === "qa_open_id");
    expect(qaAssignee).toBeDefined();
    expect(qaAssignee?.name).toBe("QA 점검 계정 (정상 문서)");

    const otherAssignee = result.find((a) => a.openId === "other_user_id");
    expect(otherAssignee).toBeDefined();
    expect(otherAssignee?.name).toBe("일반 상담원");
  });
});
