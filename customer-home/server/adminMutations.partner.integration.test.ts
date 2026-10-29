import { describe, expect, it, beforeEach, vi } from "vitest";

import { TRPCError } from "@trpc/server";

import { getTestDb, callerAs, TEST_USERS } from "./integration.setup.js";
import { savePartnerBankAccount } from "./db/partnerBankAccounts.js";
import { generatePartnerPortalToken } from "./db/partnerPortal.js";
import { privatePut } from "./storagePrivate.js";

describe("partnerAdmin.createSurvey", () => {
  const db = getTestDb();
  const consultId = "partner-survey-test-consult";

  beforeEach(async () => {
    await db.collection("consultationRequests").doc(consultId).set({
      id: consultId,
      branchId: "gangnam",
      assignedToUserId: TEST_USERS.agent.id,
      name: "설문파트너고객",
      phone: "01012345678",
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
  });

  it("관리자 권한으로 설문을 생성하고 leadSurveys 컬렉션에 토큰이 발급된다", async () => {
    const caller = callerAs(TEST_USERS.manager.openId);
    const token = await caller.partnerAdmin.createSurvey({ consultationId: consultId });
    expect(typeof token).toBe("string");

    const snap = await db.collection("leadSurveys").where("accessToken", "==", token).get();
    expect(snap.empty).toBe(false);
    expect(snap.docs[0].data()?.consultationId).toBe(consultId);
  });

  it("승인 대기 계정으로 생성 시 FORBIDDEN 거절된다", async () => {
    const caller = callerAs(TEST_USERS.pending.openId);
    await expect(
      caller.partnerAdmin.createSurvey({ consultationId: consultId })
    ).rejects.toThrow(TRPCError);
  });
});

describe("partnerAdmin.setReferralCodeEnabled", () => {
  const db = getTestDb();
  const codeId = "REF-INTEG-TEST-01";

  beforeEach(async () => {
    await db.collection("referralCodes").doc(codeId).set({
      code: codeId,
      enabled: true,
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
  });

  it("최고관리자 권한으로 추천인 코드를 비활성화하고 Firestore에 저장된다", async () => {
    const caller = callerAs(TEST_USERS.superAdmin.openId);
    await caller.partnerAdmin.setReferralCodeEnabled({ id: codeId, enabled: false });

    const docSnap = await db.collection("referralCodes").doc(codeId).get();
    expect(docSnap.data()?.enabled).toBe(false);
  });

  it("상담원 권한으로 비활성화 시도 시 FORBIDDEN 거절되고 enabled 상태가 유지된다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    await expect(
      caller.partnerAdmin.setReferralCodeEnabled({ id: codeId, enabled: false })
    ).rejects.toThrow(TRPCError);

    const docSnap = await db.collection("referralCodes").doc(codeId).get();
    expect(docSnap.data()?.enabled).toBe(true);
  });
});

describe("partnerAdmin.revealBankAccount", () => {
  const db = getTestDb();
  const partnerId = "partner-bank-test-user-01";

  beforeEach(async () => {
    await db.collection("partnerBankAccounts").doc(partnerId).delete();
    await db.collection("consultationRequests").doc(partnerId).set({
      id: partnerId,
      branchId: "gangnam",
      assignedToUserId: TEST_USERS.agent.id,
      name: "계좌시험파트너",
      phone: "01011112222",
      partnerApprovalStatus: "approved",
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
    await savePartnerBankAccount(partnerId, "국민은행", "123-456-789012", "홍길동");
    const docSnap = await db.collection("partnerBankAccounts").doc(partnerId).get();
    const pendingData = docSnap.data()?.pending;
    expect(pendingData).toBeDefined();
    expect(pendingData?.maskedAccount).toBe("***-9012");
    expect(docSnap.data()?.cipherText).toBeUndefined();

    // 대표 권한으로 승인 호출 뒤 새 계좌 활성화
    const presCaller = callerAs(TEST_USERS.president.openId);
    await presCaller.partnerBankApproval.approve({
      partnerId,
      expectedRequestId: pendingData.requestId,
    });
    const approvedSnap = await db.collection("partnerBankAccounts").doc(partnerId).get();
    expect(approvedSnap.data()?.maskedAccount).toBe("***-9012");
    expect(approvedSnap.data()?.cipherText).toBeDefined();
  });

  it("사장님 권한으로 파트너 계좌를 복호화 조회하고 감사로그가 기록된다", async () => {
    const caller = callerAs(TEST_USERS.president.openId);
    const res = await caller.partnerAdmin.revealBankAccount({ partnerId });
    expect(res.bankName).toBe("국민은행");
    expect(res.accountNumber).toBe("123-456-789012");
    expect(res.last4).toBe("9012");

    const auditSnap = await db
      .collection("auditLogs")
      .where("action", "==", "partner.reveal_bank_account")
      .where("entityId", "==", partnerId)
      .get();
    expect(auditSnap.empty).toBe(false);
  });

  it("상담원 권한으로 계좌 열람 시도 시 FORBIDDEN 거절된다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    await expect(
      caller.partnerAdmin.revealBankAccount({ partnerId })
    ).rejects.toThrow(TRPCError);
  });
});

describe("partnerCampaign.create", () => {
  const db = getTestDb();

  it("팀장 이상 권한으로 캠페인을 생성하고 partnerCampaigns 컬렉션에 저장된다", async () => {
    const caller = callerAs(TEST_USERS.manager.openId);
    const res = await caller.partnerCampaign.create({
      name: "통합테스트캠페인",
      slug: `integ-campaign-${Date.now()}`,
      channel: "instagram",
      utmSource: "qa_source",
      utmMedium: "qa_medium",
      utmCampaign: "qa_campaign",
    });
    expect(res.id).toBeDefined();

    const docSnap = await db.collection("partnerCampaigns").doc(res.id).get();
    expect(docSnap.exists).toBe(true);
    expect(docSnap.data()?.name).toBe("통합테스트캠페인");
  });

  it("승인 대기 계정으로 생성 시 FORBIDDEN 거절된다", async () => {
    const caller = callerAs(TEST_USERS.pending.openId);
    await expect(
      caller.partnerCampaign.create({
        name: "미승인캠페인",
        slug: "pending-campaign",
        channel: "instagram",
        utmSource: "src",
        utmMedium: "med",
        utmCampaign: "camp",
      })
    ).rejects.toThrow(TRPCError);
  });
});

describe("partnerPortal.uploadDoc", () => {
  const db = getTestDb();
  const partnerId = "partner-upload-doc-test";
  let token = "";

  beforeEach(async () => {
    vi.mocked(privatePut).mockClear();
    token = generatePartnerPortalToken({ partnerId, branchId: "gangnam", code: "P-DOC" });
    await db.collection("referralCodes").doc("P-DOC").set({
      code: "P-DOC",
      partnerId,
      branchId: "gangnam",
      enabled: true,
    });
    await db.collection("system_feature_flags").doc("partner_doc_upload").set({
      key: "partner_doc_upload",
      isEnabled: true,
      updatedAt: new Date(),
    });
  });

  it("유효한 포털 토큰으로 신분증 서류를 정상 업로드하고 partnerDocs 컬렉션에 저장된다", async () => {
    const caller = callerAs();
    const res = await caller.partnerPortal.uploadDoc({
      token,
      docType: "id_card",
      fileName: "sample.png",
      base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      mimeType: "image/png",
    });
    expect(res.success).toBe(true);
    expect(res.docId).toBeDefined();
    expect((res as any).fileUrl).toBeUndefined();
    expect(res.fileName).toBe("sample.png");

    const docSnap = await db.collection("partner_documents").doc(res.docId).get();
    expect(docSnap.exists).toBe(true);
    expect(docSnap.data()?.docType).toBe("id_card");
    expect(docSnap.data()?.fileUrl).toBe("");
    expect(docSnap.data()?.fileKey).toMatch(/^partner-docs\//);

    expect(privatePut).toHaveBeenCalledTimes(1);
    expect(vi.mocked(privatePut).mock.calls[0][0]).toMatch(/^partner-docs\/partner-upload-doc-test\//);
  });

  it("유효하지 않은 토큰으로 업로드 시 UNAUTHORIZED 거절된다", async () => {
    const caller = callerAs();
    const beforeSnap = await db.collection("partner_documents").where("partnerId", "==", partnerId).get();
    const beforeCount = beforeSnap.size;

    await expect(
      caller.partnerPortal.uploadDoc({
        token: ["invalid", "expired", "token"].join("."),
        docType: "id_card",
        fileName: "sample.png",
        base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        mimeType: "image/png",
      })
    ).rejects.toThrow(TRPCError);

    expect(privatePut).toHaveBeenCalledTimes(0);
    const afterSnap = await db.collection("partner_documents").where("partnerId", "==", partnerId).get();
    expect(afterSnap.size).toBe(beforeCount);
  });
});
