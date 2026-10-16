import { describe, it, expect } from "vitest";
import {
  consultFingerprint,
  nextConsultKey,
  buildStorePayload,
  ConsultFormValues,
} from "./storeConsultLogic";
import { nextMessageKey } from "../components/portal/useMessageKey";

describe("IDM1 client store consultation idempotency logic", () => {
  const baseValues: ConsultFormValues = {
    name: "홍길동",
    phone: "010-1234-5678",
    consent: true,
  };

  describe("consultFingerprint", () => {
    it("전화 하이픈 차이는 같은 지문으로 처리된다", () => {
      const fp1 = consultFingerprint({ name: "홍길동", phone: "010-1234-5678" });
      const fp2 = consultFingerprint({ name: "홍길동", phone: "01012345678" });
      expect(fp1).toBe(fp2);
    });

    it("이름이 다르면 다른 지문이 생성된다", () => {
      const fp1 = consultFingerprint({ name: "홍길동", phone: "010-1234-5678" });
      const fp2 = consultFingerprint({ name: "김철수", phone: "010-1234-5678" });
      expect(fp1).not.toBe(fp2);
    });

    it("제품이 다르면 다른 지문이 생성된다", () => {
      const fp1 = consultFingerprint(baseValues, [{ productId: "p1" }]);
      const fp2 = consultFingerprint(baseValues, [{ productId: "p2" }]);
      expect(fp1).not.toBe(fp2);
    });

    it("제품 정렬 순서가 달라도 동일한 지문이 생성된다", () => {
      const fp1 = consultFingerprint(baseValues, [{ productId: "p1" }, { productId: "p2" }]);
      const fp2 = consultFingerprint(baseValues, [{ productId: "p2" }, { productId: "p1" }]);
      expect(fp1).toBe(fp2);
    });

    it("관심 분야 정렬 순서가 달라도 동일한 지문이 생성된다", () => {
      const fp1 = consultFingerprint({ ...baseValues, interestCategories: ["cat-b", "cat-a"] });
      const fp2 = consultFingerprint({ ...baseValues, interestCategories: ["cat-a", "cat-b"] });
      expect(fp1).toBe(fp2);
    });
  });

  describe("nextConsultKey", () => {
    const mockUuid = () => "mock-uuid-1234";
    const newUuid = () => "mock-uuid-5678";

    it("prev 없음 → 새 키를 발급한다", () => {
      const key = nextConsultKey(null, "fp-1", mockUuid);
      expect(key).toBe("mock-uuid-1234");
    });

    it("같은 fp → 기존 키를 재사용한다", () => {
      const prev = { key: "existing-key", fp: "fp-1" };
      const key = nextConsultKey(prev, "fp-1", newUuid);
      expect(key).toBe("existing-key");
    });

    it("다른 fp → 새 키를 발급한다", () => {
      const prev = { key: "existing-key", fp: "fp-1" };
      const key = nextConsultKey(prev, "fp-2", newUuid);
      expect(key).toBe("mock-uuid-5678");
    });
  });

  describe("buildStorePayload", () => {
    it("idempotencyKey 를 넘기면 해당 키가 payload 에 반영된다", () => {
      const customKey = "my-custom-idempotency-key";
      const payload = buildStorePayload({
        values: baseValues,
        idempotencyKey: customKey,
      });
      expect(payload.idempotencyKey).toBe(customKey);
    });

    it("idempotencyKey 가 없으면 자동으로 uuid 키가 생성된다", () => {
      const payload = buildStorePayload({
        values: baseValues,
      });
      expect(payload.idempotencyKey).toBeDefined();
      expect(typeof payload.idempotencyKey).toBe("string");
      expect(payload.idempotencyKey.length).toBeGreaterThan(10);
    });
  });

  describe("nextMessageKey", () => {
    const mockUuid = () => "mock-msg-uuid-1234";
    const newUuid = () => "mock-msg-uuid-5678";

    it("prev 없음 → 새 키를 발급한다", () => {
      const key = nextMessageKey(null, "안녕하세요", mockUuid);
      expect(key).toBe("mock-msg-uuid-1234");
    });

    it("같은 text → 같은 키를 재사용한다", () => {
      const prev = { key: "existing-key", text: "안녕하세요" };
      const key = nextMessageKey(prev, "안녕하세요", newUuid);
      expect(key).toBe("existing-key");
    });

    it("같은 text에 앞뒤 공백 차이 → 같은 키를 재사용한다", () => {
      const prev = { key: "existing-key", text: "안녕하세요" };
      const key = nextMessageKey(prev, "  안녕하세요  ", newUuid);
      expect(key).toBe("existing-key");
    });

    it("다른 text → 새 키를 발급한다", () => {
      const prev = { key: "existing-key", text: "안녕하세요" };
      const key = nextMessageKey(prev, "반갑습니다", newUuid);
      expect(key).toBe("mock-msg-uuid-5678");
    });
  });
});

