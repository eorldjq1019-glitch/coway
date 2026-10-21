import { describe, it, expect, vi, beforeEach } from "vitest";

const mockBuildUserNameMap = vi.fn();

vi.mock("./userNameLookup.js", () => ({
  buildUserNameMap: (...args: any[]) => mockBuildUserNameMap(...args),
}));

import { attachNoteNames, UNREGISTERED_STAFF_NAME } from "./operationNoteNames.js";

describe("operationNoteNames - attachNoteNames", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) 이름 있는 사용자 → 이름", async () => {
    mockBuildUserNameMap.mockResolvedValue(
      new Map([
        ["user-1", "홍길동"],
        ["user-2", "김철수"],
      ])
    );

    const items = [
      {
        id: "note-1",
        authorId: "user-1",
        acknowledgedBy: "user-2",
      },
    ];

    const result = await attachNoteNames(items);
    expect(result[0].authorName).toBe("홍길동");
    expect(result[0].acknowledgedByName).toBe("김철수");
  });

  it("(b) 이름 없는 사용자 → '이름 미등록 직원'", async () => {
    mockBuildUserNameMap.mockResolvedValue(new Map());

    const items = [
      {
        id: "note-1",
        authorId: "unknown-author",
        acknowledgedBy: "unknown-ack",
      },
    ];

    const result = await attachNoteNames(items);
    expect(result[0].authorName).toBe(UNREGISTERED_STAFF_NAME);
    expect(result[0].acknowledgedByName).toBe(UNREGISTERED_STAFF_NAME);
  });

  it("(c) acknowledgedBy 없음 → acknowledgedByName 없음", async () => {
    mockBuildUserNameMap.mockResolvedValue(new Map([["user-1", "홍길동"]]));

    const items = [
      {
        id: "note-1",
        authorId: "user-1",
        acknowledgedBy: null,
      },
      {
        id: "note-2",
        authorId: "user-1",
      },
    ];

    const result = await attachNoteNames(items);
    expect(result[0].authorName).toBe("홍길동");
    expect(result[0].acknowledgedByName).toBeUndefined();
    expect("acknowledgedByName" in result[0]).toBe(false);

    expect(result[1].authorName).toBe("홍길동");
    expect(result[1].acknowledgedByName).toBeUndefined();
    expect("acknowledgedByName" in result[1]).toBe(false);
  });

  it("(d) 이름 조회 예외 → 목록 유지·미등록 문구", async () => {
    mockBuildUserNameMap.mockRejectedValue(new Error("Firestore connection failure"));

    const items = [
      {
        id: "note-1",
        authorId: "user-1",
        acknowledgedBy: "user-2",
      },
      {
        id: "note-2",
        authorId: "user-3",
        acknowledgedBy: null,
      },
    ];

    const result = await attachNoteNames(items);
    expect(result.length).toBe(2);
    expect(result[0].id).toBe("note-1");
    expect(result[0].authorName).toBe(UNREGISTERED_STAFF_NAME);
    expect(result[0].acknowledgedByName).toBe(UNREGISTERED_STAFF_NAME);
    expect(result[1].id).toBe("note-2");
    expect(result[1].authorName).toBe(UNREGISTERED_STAFF_NAME);
    expect(result[1].acknowledgedByName).toBeUndefined();
  });

  it("(e) 10건에 조회 함수 호출 1회", async () => {
    mockBuildUserNameMap.mockResolvedValue(new Map());

    const items = Array.from({ length: 10 }, (_, i) => ({
      id: `note-${i + 1}`,
      authorId: `user-${i + 1}`,
      acknowledgedBy: i % 2 === 0 ? `ack-${i + 1}` : null,
    }));

    const result = await attachNoteNames(items);
    expect(result.length).toBe(10);
    expect(mockBuildUserNameMap).toHaveBeenCalledTimes(1);
    const calledIds = mockBuildUserNameMap.mock.calls[0][0];
    expect(calledIds.length).toBeGreaterThanOrEqual(10);
    expect(mockBuildUserNameMap.mock.calls[0][1]).toEqual({ nameOnly: true });
  });
});
