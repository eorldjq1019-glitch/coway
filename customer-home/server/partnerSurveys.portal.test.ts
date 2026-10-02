import { describe, expect, it, beforeEach, vi } from "vitest";

let mockStaffUser: { name?: string; email?: string } = { email: "staff@example.com" };

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "consultationRequests") {
        return {
          where: () => ({
            limit: () => ({
              get: async () => ({
                empty: false,
                docs: [
                  {
                    id: "consult-1",
                    data: () => ({
                      status: "new",
                      priority: "normal",
                      assignedToUserId: "staff-doc-1",
                      preferredTime: "10:00",
                      preferredContactMethod: "전화",
                    }),
                  },
                ],
              }),
            }),
          }),
        };
      }
      if (colName === "onboardingProgress") {
        return {
          where: () => ({
            get: async () => ({ docs: [] }),
          }),
        };
      }
      if (colName === "users") {
        return {
          doc: (uid: string) => ({ id: uid }),
          where: () => ({
            limit: () => ({
              get: async () => ({ docs: [] }),
            }),
          }),
        };
      }
      return {};
    },
    getAll: async (...refs: Array<{ id: string }>) =>
      refs.map((r) => ({
        id: r.id,
        exists: true,
        data: () => (r.id === "staff-doc-1" ? mockStaffUser : undefined),
      })),
  },
}));

import { getCustomerPortal } from "./db/partnerSurveys.js";

describe("partnerSurveys - getCustomerPortal 담당자 이름 노출 검증", () => {
  beforeEach(() => {
    mockStaffUser = { email: "staff@example.com" };
  });

  it("담당자 문서에 name 없이 email만 있으면 고객 포털 assigneeName은 null이다", async () => {
    mockStaffUser = { email: "staff@example.com" };
    const portal = await getCustomerPortal("tok");
    expect(portal?.lead.assigneeName).toBeNull();
  });

  it("담당자 문서에 name이 있으면 고객 포털 assigneeName에 이름이 매핑된다", async () => {
    mockStaffUser = { name: "김상담", email: "staff@example.com" };
    const portal = await getCustomerPortal("tok");
    expect(portal?.lead.assigneeName).toBe("김상담");
  });
});
