import { describe, it, expect, vi } from "vitest";
import { planScrub, loadCredentials } from "./tokenLogScrubPlan.js";

describe("tokenLogScrubPlan — planScrub", () => {
  describe("analytics_events", () => {
    it("토큰 경로 포함 시 change: true 및 마스킹된 name 반환", () => {
      const res = planScrub("analytics_events", {
        name: "/my-consultation/secret-lead-token",
        type: "page_view",
      });
      expect(res).toEqual({
        change: true,
        update: { name: "/my-consultation/:token" },
      });
    });

    it("토큰 미포함 시 change: false", () => {
      const res = planScrub("analytics_events", {
        name: "/promo",
        type: "page_view",
      });
      expect(res).toEqual({ change: false });
    });
  });

  describe("clientErrors", () => {
    it("토큰 URL 포함 시 change: true 및 마스킹된 url 반환", () => {
      const res = planScrub("clientErrors", {
        url: "https://coway.com/plan/my-secret-plan?token=abc",
        message: "Failed",
      });
      expect(res).toEqual({
        change: true,
        update: { url: "https://coway.com/plan/:token?token=:token" },
      });
    });

    it("토큰 미포함 URL 시 change: false", () => {
      const res = planScrub("clientErrors", {
        url: "/ops-f4zbc3ay/inbox",
        message: "Network Error",
      });
      expect(res).toEqual({ change: false });
    });

    it("clientErrors message 및 stack에 토큰 포함 시 마스킹 반환", () => {
      const res = planScrub("clientErrors", {
        url: "/promo",
        message: "Error at /confirm/conf-tok-777",
        stack: "Error at /r/ref-tok-888\n    at render (/normal/app.js:1:1)",
      });
      expect(res).toEqual({
        change: true,
        update: {
          message: "Error at /confirm/:token",
          stack: "Error at /r/:token\n    at render (/normal/app.js:1:1)",
        },
      });
    });
  });

  describe("cspReports", () => {
    it("CSP 보고서에 토큰 포함 시 change: true 및 maskTokenDeep 적용", () => {
      const res = planScrub("cspReports", {
        report: {
          "document-uri": "https://coway.com/en/partner/p/secret-partner-tok",
          "blocked-uri": "https://evil.com/x",
        },
      });
      expect(res.change).toBe(true);
      if (res.change) {
        expect((res.update.report as any)["document-uri"]).toBe(
          "https://coway.com/en/partner/p/:token"
        );
        expect((res.update.report as any)["blocked-uri"]).toBe("https://evil.com/x");
      }
    });

    it("CSP 보고서에 토큰 미포함 시 change: false", () => {
      const res = planScrub("cspReports", {
        report: {
          "document-uri": "https://coway.com/promo",
          "blocked-uri": "https://evil.com/x",
        },
      });
      expect(res).toEqual({ change: false });
    });
  });

  describe("serverErrors", () => {
    it("context.path 및 lastContext.path에 토큰 포함 시 change: true 및 점 경로 반환", () => {
      const res = planScrub("serverErrors", {
        message: "Unhandled",
        context: { path: "/confirm/conf-tok-123" },
        lastContext: { path: "/r/ref-tok-456" },
      });
      expect(res).toEqual({
        change: true,
        update: {
          "context.path": "/confirm/:token",
          "lastContext.path": "/r/:token",
        },
      });
    });

    it("serverErrors message, stack, lastMessage에 토큰 포함 시 마스킹 반환", () => {
      const res = planScrub("serverErrors", {
        message: "Crash on /plan/secret-plan-999",
        stack: "Error on /my-consultation/mc-token-111",
        lastMessage: "Crash on /plan/secret-plan-999",
      });
      expect(res).toEqual({
        change: true,
        update: {
          message: "Crash on /plan/:token",
          stack: "Error on /my-consultation/:token",
          lastMessage: "Crash on /plan/:token",
        },
      });
    });

    it("context에 토큰 미포함 시 change: false", () => {
      const res = planScrub("serverErrors", {
        message: "Unhandled",
        context: { path: "/promo" },
      });
      expect(res).toEqual({ change: false });
    });
  });

  describe("auditLogs", () => {
    it("partner.approve 시 점 경로 필드 삭제(__DELETE__) 및 approved/jti/referralCode 보존 단언", () => {
      const res = planScrub("auditLogs", {
        action: "partner.approve",
        entityType: "consultation",
        entityId: "c-123",
        afterJson: {
          approved: true,
          referralCode: "REF-001",
          portalToken: ["secret", "portal", "token"].join("-"),
          portalUrl: "/partner/p/" + ["secret", "portal", "token"].join("-"),
          smsText: "[코웨이] 파트너스 승인 안내 /partner/p/" + ["secret", "portal", "token"].join("-"),
          jti: "uuid-jti-456",
        },
      });

      expect(res.change).toBe(true);
      if (res.change) {
        // 감사로그 update 키가 점 경로이고 __DELETE__ 값을 가짐
        expect(res.update).toEqual({
          "afterJson.portalToken": "__DELETE__",
          "afterJson.portalUrl": "__DELETE__",
          "afterJson.smsText": "__DELETE__",
        });

        // approved·jti·referralCode 키를 건드리지 않음
        const updateKeys = Object.keys(res.update);
        expect(updateKeys.some((k) => k.includes("approved"))).toBe(false);
        expect(updateKeys.some((k) => k.includes("jti"))).toBe(false);
        expect(updateKeys.some((k) => k.includes("referralCode"))).toBe(false);
      }
    });

    it("이미 정리된 감사로그 또는 타 action 시 change: false", () => {
      const resAlreadyCleaned = planScrub("auditLogs", {
        action: "partner.approve",
        afterJson: {
          approved: true,
          referralCode: "REF-001",
          jti: "uuid-jti-456",
        },
      });
      expect(resAlreadyCleaned).toEqual({ change: false });

      const resOtherAction = planScrub("auditLogs", {
        action: "partner.reject",
        afterJson: { rejected: true },
      });
      expect(resOtherAction).toEqual({ change: false });
    });
  });

  describe("loadCredentials", () => {
    it("유효한 서비스 계정 JSON이 주어지면 sa와 projectId를 정상 반환", () => {
      const validSa = {
        project_id: "test-coway-proj",
        client_email: "test@test-coway-proj.iam.gserviceaccount.com",
        private_key: "-----BEGIN " + "PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASC...\n-----END " + "PRIVATE KEY-----\n",
      };
      const res = loadCredentials("test-coway-proj", {
        FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(validSa),
      });
      expect(res.projectId).toBe("test-coway-proj");
      expect(res.sa).toEqual(validSa);
    });

    it("서비스 계정에 project_id/client_email/private_key 누락 시 exit 2", () => {
      const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {}) as any);
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      // project_id 누락
      loadCredentials(undefined, {
        FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
          client_email: "test@example.com",
          private_key: "key",
        }),
      });
      expect(exitSpy).toHaveBeenCalledWith(2);

      // 환경변수 VITE_FIREBASE_PROJECT_ID가 있어도 서비스 계정에 없으면 exit 2 (우회 불가)
      exitSpy.mockClear();
      loadCredentials(undefined, {
        FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
          client_email: "test@example.com",
          private_key: "key",
        }),
        VITE_FIREBASE_PROJECT_ID: "coway-2026",
      });
      expect(exitSpy).toHaveBeenCalledWith(2);

      exitSpy.mockRestore();
      consoleSpy.mockRestore();
    });

    it("--project와 sa.project_id가 불일치하면 exit 2", () => {
      const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {}) as any);
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      loadCredentials("different-project", {
        FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
          project_id: "actual-project",
          client_email: "test@example.com",
          private_key: "key",
        }),
      });
      expect(exitSpy).toHaveBeenCalledWith(2);

      exitSpy.mockRestore();
      consoleSpy.mockRestore();
    });
  });
});
