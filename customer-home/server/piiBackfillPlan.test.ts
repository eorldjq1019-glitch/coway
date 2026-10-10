import { describe, expect, it } from "vitest";
import {
  planIntakePacketBackfill,
  planAppointmentBackfill,
  planSettlementBackfill,
  planReferralUsageBackfill,
  planSatisfactionBackfill,
  planConsultationSatisfactionBackfill,
  parseBackfillArgs,
  decideExitCode,
  shouldStop,
} from "./db/piiBackfillPlan.js";
import { encryptLeadField } from "./db/leadCrypto.js";

describe("FX-B1: piiBackfillPlan tests", () => {
  describe("planIntakePacketBackfill", () => {
    it("update case 1: hqOrderedFields 배열이 있으면 __DELETE__ update 반환", () => {
      const res = planIntakePacketBackfill({
        consultationId: "c-1",
        hqOrderedFields: [{ field: "name", value: "홍길동" }],
      });
      expect(res).toEqual({
        kind: "update",
        update: { hqOrderedFields: "__DELETE__" },
      });
    });

    it("update case 2: hqOrderedFields 가 빈 배열이어도 키가 있으면 __DELETE__ update 반환", () => {
      const res = planIntakePacketBackfill({
        consultationId: "c-2",
        hqOrderedFields: [],
      });
      expect(res).toEqual({
        kind: "update",
        update: { hqOrderedFields: "__DELETE__" },
      });
    });

    it("skip case 1: hqOrderedFields 키가 아예 없는 정상 문서", () => {
      const res = planIntakePacketBackfill({
        consultationId: "c-3",
        values: { phone: "enc:v1:test" },
      });
      expect(res).toEqual({ kind: "skip", reason: "clean" });
    });

    it("skip case 2: data 가 undefined 이거나 빈 객체", () => {
      expect(planIntakePacketBackfill(undefined)).toEqual({ kind: "skip", reason: "clean" });
      expect(planIntakePacketBackfill({})).toEqual({ kind: "skip", reason: "clean" });
    });
  });

  describe("planAppointmentBackfill", () => {
    it("update case 1: 평문 customerName과 phone이 있으면 암호화 update 반환", () => {
      const res = planAppointmentBackfill({
        customerName: "홍길동",
        phone: "010-1234-5678",
        agentId: "ag-1",
      });
      expect(res.kind).toBe("update");
      if (res.kind === "update") {
        expect(res.update.customerName).toMatch(/^enc:v1:/);
        expect(res.update.phone).toMatch(/^enc:v1:/);
        expect(res.update.address).toBeUndefined();
        expect(res.update.notes).toBeUndefined();
      }
    });

    it("update case 2: address와 notes만 평문인 경우 해당 필드만 update 반환", () => {
      const res = planAppointmentBackfill({
        customerName: encryptLeadField("김철수"),
        phone: encryptLeadField("010-9999-8888"),
        address: "서울시 강남구",
        notes: "방문 희망",
      });
      expect(res.kind).toBe("update");
      if (res.kind === "update") {
        expect(res.update.customerName).toBeUndefined();
        expect(res.update.phone).toBeUndefined();
        expect(res.update.address).toMatch(/^enc:v1:/);
        expect(res.update.notes).toMatch(/^enc:v1:/);
      }
    });

    it("skip case 1: 모든 PII 필드가 이미 enc:v1: 로 암호화되어 있는 경우", () => {
      const res = planAppointmentBackfill({
        customerName: encryptLeadField("홍길동"),
        phone: encryptLeadField("010-1234-5678"),
        address: encryptLeadField("서울시 강남구"),
        notes: encryptLeadField("메모"),
      });
      expect(res).toEqual({ kind: "skip", reason: "clean" });
    });

    it("skip case 2: data 가 undefined 이거나 PII 필드가 비어있는 경우", () => {
      expect(planAppointmentBackfill(undefined)).toEqual({ kind: "skip", reason: "clean" });
      expect(
        planAppointmentBackfill({
          customerName: null as any,
          phone: undefined as any,
          address: "",
        })
      ).toEqual({ kind: "skip", reason: "clean" });
    });
  });

  describe("planSettlementBackfill", () => {
    it("update case: 평문 계좌번호가 snapshot에 있으면 update 반환", () => {
      const res = planSettlementBackfill({
        snapshot: { accountNumber: "110-123-456789" },
      });
      expect(res.kind).toBe("update");
      if (res.kind === "update") {
        expect(res.update["snapshot.accountNumber"]).toMatch(/^enc:v1:/);
      }
    });

    it("skip case: 계좌 미등록이거나 enc:v1: 이거나 undefined인 경우", () => {
      expect(planSettlementBackfill({ snapshot: { accountNumber: "계좌 미등록" } })).toEqual({ kind: "skip", reason: "clean" });
      expect(planSettlementBackfill({ snapshot: { accountNumber: encryptLeadField("123") } })).toEqual({ kind: "skip", reason: "clean" });
      expect(planSettlementBackfill(undefined)).toEqual({ kind: "skip", reason: "clean" });
    });
  });

  describe("planReferralUsageBackfill", () => {
    it("update case: 평문 customerName이 있으면 update 반환", () => {
      const res = planReferralUsageBackfill({ customerName: "홍길동" });
      expect(res.kind).toBe("update");
      if (res.kind === "update") {
        expect(res.update.customerName).toMatch(/^enc:v1:/);
      }
    });

    it("skip case: 이미 enc:v1: 이거나 undefined인 경우", () => {
      expect(planReferralUsageBackfill({ customerName: encryptLeadField("홍길동") })).toEqual({ kind: "skip", reason: "clean" });
      expect(planReferralUsageBackfill(undefined)).toEqual({ kind: "skip", reason: "clean" });
    });
  });

  describe("planSatisfactionBackfill", () => {
    it("update case: 평문 customerName 또는 comment가 있으면 update 반환", () => {
      const res = planSatisfactionBackfill({ customerName: "이순신", comment: "만족스럽습니다" });
      expect(res.kind).toBe("update");
      if (res.kind === "update") {
        expect(res.update.customerName).toMatch(/^enc:v1:/);
        expect(res.update.comment).toMatch(/^enc:v1:/);
      }
    });

    it("skip case: 이미 암호화되었거나 undefined인 경우", () => {
      expect(planSatisfactionBackfill({ customerName: encryptLeadField("이순신"), comment: encryptLeadField("만족") })).toEqual({ kind: "skip", reason: "clean" });
      expect(planSatisfactionBackfill(undefined)).toEqual({ kind: "skip", reason: "clean" });
    });
  });

  describe("planConsultationSatisfactionBackfill", () => {
    it("update case: satisfaction.comment가 평문이면 update 반환", () => {
      const res = planConsultationSatisfactionBackfill({ satisfaction: { comment: "좋아요" } });
      expect(res.kind).toBe("update");
      if (res.kind === "update") {
        expect(res.update["satisfaction.comment"]).toMatch(/^enc:v1:/);
      }
    });

    it("skip case: 이미 암호화되었거나 comment가 없는 경우", () => {
      expect(planConsultationSatisfactionBackfill({ satisfaction: { comment: encryptLeadField("좋아요") } })).toEqual({ kind: "skip", reason: "clean" });
      expect(planConsultationSatisfactionBackfill(undefined)).toEqual({ kind: "skip", reason: "clean" });
    });
  });

  describe("parseBackfillArgs", () => {
    it("(a) 인자 없음 = dry-run", () => {
      const res1 = parseBackfillArgs([]);
      expect(res1.isApply).toBe(false);
      expect(res1.mode).toBe("dry-run");

      const res2 = parseBackfillArgs(["--collection", "intakePackets"]);
      expect(res2.isApply).toBe(false);
      expect(res2.mode).toBe("dry-run");
      expect(res2.collection).toBe("intakePackets");

      expect(parseBackfillArgs(["--collection", "partnerSettlements"]).collection).toBe("partnerSettlements");
      expect(parseBackfillArgs(["--collection", "referralUsages"]).collection).toBe("referralUsages");
      expect(parseBackfillArgs(["--collection", "satisfactionSurveys"]).collection).toBe("satisfactionSurveys");
      expect(parseBackfillArgs(["--collection", "consultationRequests"]).collection).toBe("consultationRequests");
    });

    it("(b) --apply 단독 = 오류", () => {
      expect(() => parseBackfillArgs(["--collection", "intakePackets", "--apply"])).toThrow(
        /--project/
      );
    });

    it("(c) --collection 누락 = 오류", () => {
      expect(() => parseBackfillArgs(["--apply", "--project", "coway-2026"])).toThrow(
        /--collection/
      );
      expect(() => parseBackfillArgs(["--limit", "50"])).toThrow(/--collection/);
    });

    it("(d) --limit 0 = 오류", () => {
      expect(() =>
        parseBackfillArgs(["--collection", "appointments", "--limit", "0"])
      ).toThrow(/--limit/);
      expect(() =>
        parseBackfillArgs(["--collection", "appointments", "--limit", "-5"])
      ).toThrow(/--limit/);
    });
  });

  describe("decideExitCode", () => {
    it("(1) apply 모드에서 conflicts > 0 이면 exit code 1", () => {
      const exitCode = decideExitCode({ conflicts: 1, errors: 0, remainingAfter: 0 }, "apply");
      expect(exitCode).toBe(1);
    });

    it("(2) apply 모드에서 errors > 0 이거나 remainingAfter > 0 이면 exit code 1", () => {
      expect(decideExitCode({ conflicts: 0, errors: 2, remainingAfter: 0 }, "apply")).toBe(1);
      expect(decideExitCode({ conflicts: 0, errors: 0, remainingAfter: 5 }, "apply")).toBe(1);
    });

    it("(3) apply 모드에서 conflicts=0, errors=0, remainingAfter=0 이면 exit code 0", () => {
      const exitCode = decideExitCode({ conflicts: 0, errors: 0, remainingAfter: 0 }, "apply");
      expect(exitCode).toBe(0);
    });

    it("(4) dry-run 모드에서는 항상 exit code 0", () => {
      expect(decideExitCode({ conflicts: 1, errors: 1, remainingAfter: 10 }, "dry-run")).toBe(0);
    });
  });

  describe("shouldStop", () => {
    it("(1) apply 모드: 시도 건수(written + conflicts + errors) 가 limit 이상이면 true", () => {
      const counters = { written: 2, conflicts: 1, errors: 1, candidates: 10 };
      expect(shouldStop(counters, 4, "apply")).toBe(true);
      expect(shouldStop(counters, 5, "apply")).toBe(false);
    });

    it("(2) dry-run 모드: 후보 수(candidates) 가 limit 이상이면 true (시도 건수 무관)", () => {
      const counters = { written: 0, conflicts: 0, errors: 0, candidates: 5 };
      expect(shouldStop(counters, 5, "dry-run")).toBe(true);
      expect(shouldStop(counters, 6, "dry-run")).toBe(false);
    });

    it("(3) limit 이 무한대이거나 비유효 숫자이면 false", () => {
      const counters = { written: 100, conflicts: 10, errors: 5, candidates: 200 };
      expect(shouldStop(counters, Number.POSITIVE_INFINITY, "apply")).toBe(false);
      expect(shouldStop(counters, Number.POSITIVE_INFINITY, "dry-run")).toBe(false);
    });
  });
});

