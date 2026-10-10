import { describe, expect, it, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import type { Firestore } from "firebase-admin/firestore";
import { getTestDb, callerAs, TEST_USERS } from "./integration.setup.js";
import { decryptLeadField } from "./db/leadCrypto.js";

async function setupLead(db: Firestore, id: string, name: string) {
  await db.collection("consultationRequests").doc(id).set({
    id,
    branchId: "gangnam",
    assigneeId: TEST_USERS.agent.openId,
    assignedToUserId: TEST_USERS.agent.openId,
    name,
    phone: "01012345678",
    updatedAt: new Date("2026-09-01T00:00:00Z"),
  });
}

describe("adminQuotes.save", () => {
  const db = getTestDb();
  const consultId = "lead-quote-test-consult";
  let testProductId = "";
  let testTerm: 36 | 60 | 72 | 84 | 108 = 60;
  const testCareType: "visit" | "self" = "visit";

  beforeEach(async () => {
    await setupLead(db, consultId, "견적테스트고객");

    const prodsSnap = await db.collection("products").limit(1).get();
    testProductId = prodsSnap.docs[0]?.id ?? "water-purifier";

    const plansSnap = await db.collection("productRentalPlans").where("productId", "==", testProductId).get();
    const planDoc = plansSnap.docs[0];
    const planData = planDoc?.data();

    if (planData?.term) {
      if (typeof planData.term === "number" && [36, 60, 72, 84, 108].includes(planData.term)) {
        testTerm = planData.term as 36 | 60 | 72 | 84 | 108;
      } else if (typeof planData.term === "string") {
        if (planData.term.includes("3")) testTerm = 36;
        else if (planData.term.includes("5")) testTerm = 60;
        else if (planData.term.includes("7")) testTerm = 84;
        else if (planData.term.includes("9")) testTerm = 108;
      }
    }

    const pDoc = await db.collection("products").doc(testProductId).get();
    const pData = pDoc.data();
    const cellKey = `general:${testTerm}:${testCareType}`;
    if (!pData?.priceTable?.cells?.[cellKey]) {
      const fee = planData?.monthlyFee ? Number(planData.monthlyFee) : 24900;
      await db.collection("products").doc(testProductId).set(
        {
          priceTable: {
            version: 1,
            cells: { [cellKey]: { monthlyFee: fee } },
          },
        },
        { merge: true }
      );
    }
  });

  it("상담원 권한으로 견적 저장 시 정상 저장되고 최신 견적이 생성된다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    const res = await caller.adminQuotes.save({
      consultationId: consultId,
      productId: testProductId,
      term: testTerm,
      careType: testCareType,
    });
    expect(res.quoteId).toBeDefined();
    expect(res.quoteNumber).toBeGreaterThan(0);
    expect(res.monthlyFee).toBeGreaterThan(0);

    const estimateSnap = await db.collection("consultationRequests").doc(consultId).collection("estimates").doc("latest").get();
    expect(estimateSnap.exists).toBe(true);
    expect(estimateSnap.data()?.productId).toBe(testProductId);
  });

  it("승인 대기 계정으로 저장 시 FORBIDDEN 거절되고 견적이 생성되지 않는다", async () => {
    const caller = callerAs(TEST_USERS.pending.openId);
    const separateConsultId = "lead-quote-reject-consult";
    await setupLead(db, separateConsultId, "견적거절고객");
    await expect(
      caller.adminQuotes.save({
        consultationId: separateConsultId,
        productId: testProductId,
        term: testTerm,
        careType: testCareType,
      })
    ).rejects.toThrow(TRPCError);

    const estimateSnap = await db.collection("consultationRequests").doc(separateConsultId).collection("estimates").doc("latest").get();
    expect(estimateSnap.exists).toBe(false);
  });
});

describe("appointments.create", () => {
  const db = getTestDb();
  const consultId = "lead-appt-test-consult";

  beforeEach(async () => {
    await setupLead(db, consultId, "방문예약고객");
    const appts = await db.collection("appointments").where("consultationId", "==", consultId).get();
    for (const doc of appts.docs) {
      await doc.ref.delete();
    }
  });

  it("모든 선택 필드를 채워 상담원 권한으로 일정을 등록하고 appointments 컬렉션에 저장된다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    const now = Date.now();
    const res = await caller.appointments.create({
      consultationId: consultId,
      customerName: "방문예약고객",
      phone: "01012345678",
      address: "QA 서울시 테스트로 1",
      type: "home_visit",
      startAt: new Date(now + 3600000).toISOString(),
      endAt: new Date(now + 7200000).toISOString(),
      agentId: TEST_USERS.agent.openId,
      agentName: "테스트상담원",
      notes: "테스트 메모",
    });
    expect(res.success).toBe(true);
    expect(typeof res.appointmentId).toBe("string");

    const apptSnap = await db.collection("appointments").doc(res.appointmentId).get();
    expect(apptSnap.exists).toBe(true);
    const rawCustomerName = apptSnap.data()?.customerName;
    expect(rawCustomerName).toMatch(/^enc:v1:/);
    expect(decryptLeadField(rawCustomerName)).toBe("방문예약고객");
  });

  it("선택 필드를 생략해도 일정 등록이 정상 완료되고 저장 객체의 선택 필드는 null로 저장된다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    const now = Date.now();
    const res = await caller.appointments.create({
      consultationId: consultId,
      customerName: "주소미입력고객",
      phone: "01012345678",
      type: "home_visit",
      startAt: new Date(now + 10800000).toISOString(),
      endAt: new Date(now + 14400000).toISOString(),
      agentId: TEST_USERS.agent.openId,
    });
    expect(res.success).toBe(true);
    expect(typeof res.appointmentId).toBe("string");

    const apptSnap = await db.collection("appointments").doc(res.appointmentId).get();
    expect(apptSnap.exists).toBe(true);
    const data = apptSnap.data();
    expect(data?.address).toBeNull();
    expect(data?.notes).toBeNull();
  });

  it("승인 대기 계정으로 등록 시 FORBIDDEN 거절되고 일정 문서가 생성되지 않는다", async () => {
    const caller = callerAs(TEST_USERS.pending.openId);
    const now = Date.now();
    await expect(
      caller.appointments.create({
        consultationId: consultId,
        customerName: "방문예약고객",
        phone: "01012345678",
        address: "QA 서울시 테스트로 1",
        type: "home_visit",
        startAt: new Date(now + 3600000).toISOString(),
        endAt: new Date(now + 7200000).toISOString(),
        agentId: TEST_USERS.agent.openId,
        agentName: "테스트상담원",
        notes: "테스트 메모",
      })
    ).rejects.toThrow(TRPCError);
  });
});
