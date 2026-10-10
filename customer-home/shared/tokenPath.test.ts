import { describe, it, expect } from "vitest";
import { maskTokenPath, maskTokenDeep } from "./tokenPath";

describe("shared/tokenPath", () => {
  describe("maskTokenPath", () => {
    it("1. 경로 5종 토큰 마스킹", () => {
      expect(maskTokenPath("/my-consultation/lead-token-123")).toBe("/my-consultation/:token");
      expect(maskTokenPath("/partner/p/partner-token-456")).toBe("/partner/p/:token");
      expect(maskTokenPath("/plan/plan-token-789")).toBe("/plan/:token");
      expect(maskTokenPath("/confirm/confirm-token-abc")).toBe("/confirm/:token");
      expect(maskTokenPath("/r/referral-code-xyz")).toBe("/r/:token");
    });

    it("2. 언어 접두 2종 경로 마스킹", () => {
      expect(maskTokenPath("/ko/plan/plan-token-ko")).toBe("/ko/plan/:token");
      expect(maskTokenPath("/en/partner/p/partner-token-en")).toBe("/en/partner/p/:token");
    });

    it("3. /api/agent/confirm 경로 마스킹", () => {
      expect(maskTokenPath("/api/agent/confirm/agent-conf-123")).toBe("/api/agent/confirm/:token");
    });

    it("4. 쿼리 token·customer 및 기타 타깃 쿼리 마스킹", () => {
      expect(maskTokenPath("/customer?token=secret-token")).toBe("/customer?token=:token");
      expect(
        maskTokenPath("/apply/complete?token=sec-tok&customer=cust-777&page=1")
      ).toBe("/apply/complete?token=:token&customer=:token&page=1");
      expect(maskTokenPath("token=sec-tok&customer=cust-777")).toBe("token=:token&customer=:token");
      expect(maskTokenPath("?t=tok&code=auth&jti=jti-123&keep=ok")).toBe("?t=:token&code=:token&jti=:token&keep=ok");
    });

    it("5. 무관 경로 불변", () => {
      expect(maskTokenPath("/promo")).toBe("/promo");
      expect(maskTokenPath("/ops-f4zbc3ay/inbox")).toBe("/ops-f4zbc3ay/inbox");
    });

    it("6. 전체 URL 호스트 유지 및 경로/쿼리 마스킹, 해시 보존", () => {
      expect(
        maskTokenPath("https://coway.com/ko/plan/my-plan?token=secret#section2")
      ).toBe("https://coway.com/ko/plan/:token?token=:token#section2");
      expect(
        maskTokenPath("https://example.com/my-consultation/abc123")
      ).toBe("https://example.com/my-consultation/:token");
    });

    it("7. 비문자열 입력 시 그대로 반환", () => {
      expect(maskTokenPath(null as any)).toBeNull();
      expect(maskTokenPath(undefined as any)).toBeUndefined();
      expect(maskTokenPath(12345 as any)).toBe(12345 as any);
    });
  });

  describe("maskTokenDeep", () => {
    it("8. 중첩 객체 깊이 4까지 재귀 및 깊이 5 이상 [depth-limit] 치환, 원본 불변 확인", () => {
      // root (depth 0)
      const original = {
        l1: { // depth 1
          l2: { // depth 2
            l3: { // depth 3
              l4String: "/plan/secret-plan-4", // depth 4: string -> masked
              l4Obj: { // depth 4: object
                l5Val: "too-deep-value", // depth 5: -> [depth-limit]
              },
            },
            directToken: "/r/ref-123", // depth 3: string -> masked
          },
          arr: ["/my-consultation/abc", { nested: "/confirm/def" }], // arr is depth 2
        },
      };

      const clone = JSON.parse(JSON.stringify(original));
      const masked = maskTokenDeep(original) as any;

      // 원본 객체 불변 확인
      expect(original).toEqual(clone);

      // 깊이 4 문자열 마스킹 확인
      expect(masked.l1.l2.l3.l4String).toBe("/plan/:token");
      expect(masked.l1.l2.directToken).toBe("/r/:token");
      expect(masked.l1.arr[0]).toBe("/my-consultation/:token");
      expect(masked.l1.arr[1].nested).toBe("/confirm/:token");

      // 깊이 5 이상 치환 확인
      expect(masked.l1.l2.l3.l4Obj.l5Val).toBe("[depth-limit]");
    });
  });
});
