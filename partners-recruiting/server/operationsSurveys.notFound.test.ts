import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { LEAD_SURVEYS } from "../shared/collections.js";

const { store, writeCount, mockFirestore } = vi.hoisted(() => {
  const store: Record<string, Array<{ id: string; data: Record<string, any> }>> = {};
  let writeCount = 0;
  const mockFirestore = {
    collection: (colName: string) => ({
      where: () => ({
        limit: () => ({
          get: async () => {
            const list = store[colName] ?? [];
            return {
              empty: list.length === 0,
              docs: list.map((d) => ({
                id: d.id,
                data: () => d.data,
                ref: {
                  update: async () => {
                    writeCount++;
                  },
                },
              })),
            };
          },
        }),
      }),
      add: async () => {
        writeCount++;
        return { id: "new-id" };
      },
    }),
  };
  return { store, writeCount: () => writeCount, mockFirestore };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));

import { submitLeadSurvey } from "./db/operationsSurveys.js";

describe("operationsSurveys not found", () => {
  beforeEach(() => {
    store[LEAD_SURVEYS] = [];
  });

  it("설문 문서 없음 -> TRPCError code NOT_FOUND, 쓰기 0회", async () => {
    const initialWrites = writeCount();
    await expect(submitLeadSurvey("non-existent-token", 5, "의견")).rejects.toSatisfy((err: unknown) => {
      return err instanceof TRPCError && err.code === "NOT_FOUND" && err.message === "설문 정보를 찾을 수 없습니다.";
    });
    expect(writeCount() - initialWrites).toBe(0);
  });
});
