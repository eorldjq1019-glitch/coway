import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockSet, mockAdd, mockAuditAdd, mockFirestore, storeState } = vi.hoisted(() => {
  const mockSet = vi.fn().mockResolvedValue(undefined);
  const mockAdd = vi.fn().mockResolvedValue({ id: "mock-new-id" });
  const mockAuditAdd = vi.fn().mockResolvedValue({ id: "mock-audit-id" });
  const storeState = { docs: [] as Array<{ id: string; data: Record<string, any> }> };

  function createQueryMock(
    filters: Array<{ field: string; op: string; val: any }>,
    orders: Array<{ field: string; dir: string }>,
    limitVal?: number,
    startAfterDoc?: any
  ): any {
    return {
      where(field: string, op: string, val: any) {
        return createQueryMock([...filters, { field, op, val }], orders, limitVal, startAfterDoc);
      },
      orderBy(field: string, dir: string = "asc") {
        return createQueryMock(filters, [...orders, { field, dir }], limitVal, startAfterDoc);
      },
      limit(n: number) {
        return createQueryMock(filters, orders, n, startAfterDoc);
      },
      startAfter(cursorDoc: any) {
        return createQueryMock(filters, orders, limitVal, cursorDoc);
      },
      async get() {
        let filtered = storeState.docs.filter((item) => {
          for (const f of filters) {
            const itemVal = item.data[f.field];
            if (f.op === "==" && itemVal !== f.val) return false;
            if (f.op === ">=" && !(itemVal instanceof Date ? itemVal >= f.val : new Date(itemVal) >= new Date(f.val))) return false;
            if (f.op === "<" && !(itemVal instanceof Date ? itemVal < f.val : new Date(itemVal) < new Date(f.val))) return false;
          }
          return true;
        });

        filtered.sort((a, b) => {
          const ta = new Date(a.data.createdAt).getTime();
          const tb = new Date(b.data.createdAt).getTime();
          return tb - ta;
        });

        if (startAfterDoc) {
          const idx = filtered.findIndex((d) => d.id === startAfterDoc.id);
          if (idx >= 0) filtered = filtered.slice(idx + 1);
        }

        if (typeof limitVal === "number") {
          filtered = filtered.slice(0, limitVal);
        }

        return {
          docs: filtered.map((d) => ({
            id: d.id,
            data: () => d.data,
          })),
        };
      },
    };
  }

  const mockFirestore = {
    collection: vi.fn((colName: string) => {
      if (colName === "auditLogs") {
        return {
          add: mockAuditAdd,
        };
      }
      return {
        doc: vi.fn((docId: string) => ({
          get: vi.fn(async () => {
            const found = storeState.docs.find((d) => d.id === docId);
            return {
              exists: Boolean(found),
              id: docId,
              data: () => found?.data,
            };
          }),
          set: mockSet,
        })),
        add: mockAdd,
        where: vi.fn((field: string, op: string, val: any) => {
          return createQueryMock([{ field, op, val }], [], undefined, undefined);
        }),
      };
    }),
  };

  return { mockSet, mockAdd, mockAuditAdd, mockFirestore, storeState };
});

vi.mock("../_core/firestore.js", () => ({
  firestore: mockFirestore,
}));

vi.mock("../db.js", () => ({
  createAuditLog: vi.fn(async (log: any) => mockAuditAdd(log)),
}));

import { router } from "../_core/trpc.js";
import {
  listOperationNotesByDay,
  normalizeOperationNote,
} from "./operationNotes.js";
import { operationNotesProcedures } from "../routers/operationNotesProcedures.js";

const testRouter = router(operationNotesProcedures);

describe("HN1: operationNotes DB 및 권한 격리 시험", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeState.docs = [];
  });

  it("(a) KST 경계 — 2026-10-20T15:30Z 메모는 10-21 목록에 포함된다", async () => {
    storeState.docs = [
      {
        id: "note-border",
        data: {
          entityType: "branch",
          entityId: "branch-a",
          authorId: "agent-1",
          body: "20일 15:30Z (KST 21일 00:30)",
          priority: "normal",
          createdAt: new Date("2026-10-20T15:30:00.000Z"),
          updatedAt: new Date("2026-10-20T15:30:00.000Z"),
        },
      },
      {
        id: "note-prev-day",
        data: {
          entityType: "branch",
          entityId: "branch-a",
          authorId: "agent-1",
          body: "20일 14:30Z (KST 20일 23:30)",
          priority: "normal",
          createdAt: new Date("2026-10-20T14:30:00.000Z"),
          updatedAt: new Date("2026-10-20T14:30:00.000Z"),
        },
      },
    ];

    const res = await listOperationNotesByDay({
      entityType: "branch",
      entityId: "branch-a",
      dateKst: "2026-10-21",
    });

    expect(res.items.map((i) => i.id)).toContain("note-border");
    expect(res.items.map((i) => i.id)).not.toContain("note-prev-day");
  });

  it("(b) pageSize 10 에 11건이면 nextCursor 있음, 10건이면 없음", async () => {
    const makeNotes = (count: number) =>
      Array.from({ length: count }, (_, i) => ({
        id: `note-${i + 1}`,
        data: {
          entityType: "branch",
          entityId: "branch-a",
          authorId: "agent-1",
          body: `메모 ${i + 1}`,
          priority: "normal",
          createdAt: new Date(new Date("2026-10-21T02:00:00.000Z").getTime() - i * 60000),
          updatedAt: new Date("2026-10-21T02:00:00.000Z"),
        },
      }));

    // 11건인 경우
    storeState.docs = makeNotes(11);
    const res11 = await listOperationNotesByDay({
      entityType: "branch",
      entityId: "branch-a",
      dateKst: "2026-10-21",
      pageSize: 10,
    });
    expect(res11.items.length).toBe(10);
    expect(res11.nextCursor).toBe("note-10");

    // 10건인 경우
    storeState.docs = makeNotes(10);
    const res10 = await listOperationNotesByDay({
      entityType: "branch",
      entityId: "branch-a",
      dateKst: "2026-10-21",
      pageSize: 10,
    });
    expect(res10.items.length).toBe(10);
    expect(res10.nextCursor).toBeNull();
  });

  it("(c) deletedAt 있는 건 제외된다", async () => {
    storeState.docs = [
      {
        id: "note-active",
        data: {
          entityType: "branch",
          entityId: "branch-a",
          authorId: "agent-1",
          body: "정상 메모",
          priority: "normal",
          createdAt: new Date("2026-10-21T03:00:00.000Z"),
        },
      },
      {
        id: "note-deleted",
        data: {
          entityType: "branch",
          entityId: "branch-a",
          authorId: "agent-2",
          body: "삭제된 메모",
          priority: "normal",
          createdAt: new Date("2026-10-21T04:00:00.000Z"),
          deletedAt: new Date("2026-10-21T05:00:00.000Z"),
          deletedBy: "agent-2",
        },
      },
    ];

    const res = await listOperationNotesByDay({
      entityType: "branch",
      entityId: "branch-a",
      dateKst: "2026-10-21",
    });

    expect(res.items.map((i) => i.id)).toEqual(["note-active"]);
  });

  it("(d) 옛 본문 '[URGENT] 손님 재방문' → priority urgent·본문 '손님 재방문'", () => {
    const parsed = normalizeOperationNote(
      {
        entityType: "branch",
        entityId: "branch-a",
        authorId: "agent-1",
        body: "[URGENT] 손님 재방문",
        createdAt: new Date("2026-10-21T01:00:00.000Z"),
      },
      "old-note-1"
    );

    expect(parsed.priority).toBe("urgent");
    expect(parsed.body).toBe("손님 재방문");
  });

  it("(e) 수정·삭제: 작성자 OK, 다른 팀장 FORBIDDEN, 대표 OK, 타 지점 FORBIDDEN(대표 제외) — 거부 시 update/set 0회 단언", async () => {
    storeState.docs = [
      {
        id: "note-perm-1",
        data: {
          entityType: "branch",
          entityId: "branch-gangnam",
          authorId: "author-gangnam",
          body: "강남 인계 원본",
          priority: "normal",
        },
      },
    ];

    const callerFor = (user: any) => testRouter.createCaller({ user } as any);

    // 1. 작성자 본인 (같은 지점 팀장) -> 수정 및 삭제 OK
    mockSet.mockClear();
    await expect(callerFor({ openId: "author-gangnam", role: "manager", branchId: "branch-gangnam" }).updateOperationNote({ noteId: "note-perm-1", body: "수정 요청", priority: "important" })).resolves.toEqual({ success: true });
    expect(mockSet).toHaveBeenCalledTimes(1);

    mockSet.mockClear();
    await expect(callerFor({ openId: "author-gangnam", role: "manager", branchId: "branch-gangnam" }).deleteOperationNote({ noteId: "note-perm-1" })).resolves.toEqual({ success: true });
    expect(mockSet).toHaveBeenCalledTimes(1);

    // 2. 다른 팀장 (같은 지점 다른 팀장) -> FORBIDDEN & set 0회
    mockSet.mockClear();
    await expect(callerFor({ openId: "other-manager", role: "manager", branchId: "branch-gangnam" }).updateOperationNote({ noteId: "note-perm-1", body: "수정 시도" })).rejects.toThrow("작성자 본인 또는 대표");
    expect(mockSet).toHaveBeenCalledTimes(0);

    mockSet.mockClear();
    await expect(callerFor({ openId: "other-manager", role: "manager", branchId: "branch-gangnam" }).deleteOperationNote({ noteId: "note-perm-1" })).rejects.toThrow("작성자 본인 또는 대표");
    expect(mockSet).toHaveBeenCalledTimes(0);

    // 3. 대표 (president) -> 타인 메모라도 OK
    mockSet.mockClear();
    await expect(callerFor({ openId: "pres-1", role: "president", branchId: "hq" }).updateOperationNote({ noteId: "note-perm-1", body: "대표 수정" })).resolves.toEqual({ success: true });
    expect(mockSet).toHaveBeenCalledTimes(1);

    mockSet.mockClear();
    await expect(callerFor({ openId: "pres-1", role: "president", branchId: "hq" }).deleteOperationNote({ noteId: "note-perm-1" })).resolves.toEqual({ success: true });
    expect(mockSet).toHaveBeenCalledTimes(1);

    // 4. 타 지점 팀장 (작성자 ID와 같더라도 타 지점 소속이면 거부) -> FORBIDDEN & set 0회
    mockSet.mockClear();
    await expect(callerFor({ openId: "author-gangnam", role: "manager", branchId: "branch-other" }).updateOperationNote({ noteId: "note-perm-1", body: "수정 시도" })).rejects.toThrow("타 지점");
    expect(mockSet).toHaveBeenCalledTimes(0);

    mockSet.mockClear();
    await expect(callerFor({ openId: "author-gangnam", role: "manager", branchId: "branch-other" }).deleteOperationNote({ noteId: "note-perm-1" })).rejects.toThrow("타 지점");
    expect(mockSet).toHaveBeenCalledTimes(0);
  });
});
