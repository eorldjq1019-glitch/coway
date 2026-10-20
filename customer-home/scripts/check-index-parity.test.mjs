import { describe, it, expect } from "vitest";
import { extractIndexRequirements, hasMatchingIndex } from "./check-index-parity.mjs";

describe("check-index-parity", () => {
  it("(a) 같음+범위, 맞는 ASC 인덱스 있음 → 통과", () => {
    const code = `
      await firestore.collection("testCol")
        .where("userId", "==", "u1")
        .where("createdAt", ">=", new Date())
        .get();
    `;
    const reqs = extractIndexRequirements("dummy.ts", code);
    expect(reqs).toHaveLength(1);
    expect(reqs[0]).toMatchObject({
      collection: "testCol",
      fields: ["userId", "createdAt"],
      direction: "asc",
    });

    const definedIndexes = [
      {
        collectionGroup: "testCol",
        fields: [
          { fieldPath: "userId", order: "ASCENDING" },
          { fieldPath: "createdAt", order: "ASCENDING" },
        ],
      },
    ];
    expect(hasMatchingIndex(definedIndexes, reqs[0])).toBe(true);
  });

  it("(b) DESC 만 있음 → 위반", () => {
    const code = `
      await firestore.collection("testCol")
        .where("userId", "==", "u1")
        .where("createdAt", ">=", new Date())
        .get();
    `;
    const reqs = extractIndexRequirements("dummy.ts", code);
    expect(reqs).toHaveLength(1);

    const definedIndexes = [
      {
        collectionGroup: "testCol",
        fields: [
          { fieldPath: "userId", order: "ASCENDING" },
          { fieldPath: "createdAt", order: "DESCENDING" },
        ],
      },
    ];
    expect(hasMatchingIndex(definedIndexes, reqs[0])).toBe(false);
  });

  it("(c) tx.get( 안의 여러 줄 체인 → 인식", () => {
    const code = `
      const normSnap = await tx.get(
        firestore
          .collection("consultationRequests")
          .where("phoneHash", "==", phoneHash)
          .where("createdAt", ">=", thirtyDaysAgo)
          .limit(10)
      );
    `;
    const reqs = extractIndexRequirements("server/db/autoAssign.dedup.ts", code);
    expect(reqs).toHaveLength(1);
    expect(reqs[0]).toMatchObject({
      collection: "consultationRequests",
      fields: ["phoneHash", "createdAt"],
      direction: "asc",
      file: "autoAssign.dedup.ts",
    });
  });

  it("(d) orderBy desc 와 DESC 인덱스 → 통과", () => {
    const code = `
      await firestore.collection("operatorNotifications")
        .where("recipientId", "==", recipientId)
        .orderBy("createdAt", "desc")
        .get();
    `;
    const reqs = extractIndexRequirements("dummy.ts", code);
    expect(reqs).toHaveLength(1);
    expect(reqs[0]).toMatchObject({
      collection: "operatorNotifications",
      fields: ["recipientId", "createdAt"],
      direction: "desc",
    });

    const definedIndexes = [
      {
        collectionGroup: "operatorNotifications",
        fields: [
          { fieldPath: "recipientId", order: "ASCENDING" },
          { fieldPath: "createdAt", order: "DESCENDING" },
        ],
      },
    ];
    expect(hasMatchingIndex(definedIndexes, reqs[0])).toBe(true);
  });

  it("(e) 같음만 여러 개 → 인덱스 불필요", () => {
    const code = `
      await firestore.collection("users")
        .where("role", "==", "agent")
        .where("status", "==", "active")
        .where("branchId", "in", ["b1", "b2"])
        .get();
    `;
    const reqs = extractIndexRequirements("dummy.ts", code);
    expect(reqs).toHaveLength(0);
  });
});
