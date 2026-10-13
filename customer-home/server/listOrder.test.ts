import { describe, expect, it, vi, beforeEach } from "vitest";

interface OrderByCall {
  collection: string;
  field: string;
  direction?: string;
}

interface WhereCall {
  collection: string;
  field: string;
  op: string;
  val: any;
}

const recordedOrderBy: OrderByCall[] = [];
const recordedWhere: WhereCall[] = [];

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => {
        const queryState = {
          collection: colName,
          where(field: string, op: string, val: any) {
            recordedWhere.push({ collection: colName, field, op, val });
            return queryState;
          },
          orderBy(field: string, direction = "asc") {
            recordedOrderBy.push({ collection: colName, field, direction });
            return queryState;
          },
          limit() {
            return queryState;
          },
          async get() {
            return {
              docs: [],
            };
          },
        };
        return queryState;
      },
    },
  };
});

describe("FX-R2: 서버 조회 orderBy 정렬 검증", () => {
  beforeEach(() => {
    recordedOrderBy.length = 0;
    recordedWhere.length = 0;
  });

  it("1. clientErrors 요약 조회가 orderBy('lastSeenAt', 'desc')를 호출한다", async () => {
    const { getClientErrorsSummary } = await import("./db/clientErrors.js");
    await getClientErrorsSummary();

    const clientErrorOrders = recordedOrderBy.filter((c) => c.collection === "clientErrors");
    expect(clientErrorOrders.length).toBeGreaterThanOrEqual(1);
    expect(clientErrorOrders[0]).toEqual({
      collection: "clientErrors",
      field: "lastSeenAt",
      direction: "desc",
    });
  });

  it("2. marketingConsents.list가 needsRenewal true면 asc, 아니면 desc로 정렬한다", async () => {
    const { marketingConsentsRouter } = await import("./routers/marketingConsents.js");
    const caller = marketingConsentsRouter.createCaller({
      user: { openId: "admin-1", role: "president" },
    } as any);

    // needsRenewal: true -> asc
    await caller.list({ needsRenewal: true });
    const orderRenewal = recordedOrderBy.find((c) => c.collection === "consultationRequests" && c.field === "marketingConsentAt");
    expect(orderRenewal).toBeDefined();
    expect(orderRenewal?.direction).toBe("asc");

    recordedOrderBy.length = 0;

    // needsRenewal: false -> desc
    await caller.list({ needsRenewal: false });
    const orderNormal = recordedOrderBy.find((c) => c.collection === "consultationRequests" && c.field === "marketingConsentAt");
    expect(orderNormal).toBeDefined();
    expect(orderNormal?.direction).toBe("desc");
  });

  it("3. listMyLeadDocs가 assigneeId 질의엔 createdAt desc, assignedToUserId 질의엔 updatedAt desc를 호출한다", async () => {
    const { listMyLeadDocs } = await import("./db/leadInbox.js");
    await listMyLeadDocs("agent-123", undefined);

    const consultationOrders = recordedOrderBy.filter((c) => c.collection === "consultationRequests");
    expect(consultationOrders).toEqual([
      { collection: "consultationRequests", field: "createdAt", direction: "desc" },
      { collection: "consultationRequests", field: "updatedAt", direction: "desc" },
    ]);
  });

  it("4. 대표 범위 예약 목록이 startAt 범위 필터와 startAt asc 정렬을 호출한다", async () => {
    const { listAppointments } = await import("./db/appointments.js");
    await listAppointments({});

    const apptOrders = recordedOrderBy.filter((c) => c.collection === "appointments");
    expect(apptOrders).toEqual([
      { collection: "appointments", field: "startAt", direction: "asc" },
    ]);

    const apptWheres = recordedWhere.filter((c) => c.collection === "appointments" && c.field === "startAt");
    expect(apptWheres.some((w) => w.op === ">=")).toBe(true);
    expect(apptWheres.some((w) => w.op === "<=")).toBe(true);
  });
});
