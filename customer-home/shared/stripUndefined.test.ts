import { describe, expect, it } from "vitest";
import { stripUndefined } from "./stripUndefined.js";

describe("stripUndefined 유틸리티 테스트", () => {
  it("1. 중첩 객체: 중첩된 객체 내의 undefined 프로퍼티가 재귀적으로 제거되어야 한다", () => {
    const input = {
      channel: "general",
      specialCode: undefined,
      nested: {
        keep: "ok",
        drop: undefined,
        deeper: {
          valid: 123,
          invalid: undefined,
        },
      },
    };

    const result = stripUndefined(input);
    expect(result).toEqual({
      channel: "general",
      nested: {
        keep: "ok",
        deeper: {
          valid: 123,
        },
      },
    });
    expect("specialCode" in result).toBe(false);
    expect("drop" in (result as any).nested).toBe(false);
    expect("invalid" in (result as any).nested.deeper).toBe(false);
  });

  it("2. 배열: 배열 내 요소의 undefined 프로퍼티가 제거되고 유효한 요소가 보존되어야 한다", () => {
    const input = {
      items: [
        { productId: "p1", monthlyFee: undefined, careType: "self" },
        { productId: "p2", monthlyFee: 29900 },
        undefined,
      ],
    };

    const result = stripUndefined(input);
    expect(result).toEqual({
      items: [
        { productId: "p1", careType: "self" },
        { productId: "p2", monthlyFee: 29900 },
      ],
    });
    expect("monthlyFee" in (result as any).items[0]).toBe(false);
  });

  it("3. null 보존: null 값은 제거되거나 다른 값으로 변환되지 않고 원본 그대로 유지되어야 한다", () => {
    const input = {
      name: "홍길동",
      email: null,
      notes: null,
      extra: undefined,
    };

    const result = stripUndefined(input);
    expect(result).toEqual({
      name: "홍길동",
      email: null,
      notes: null,
    });
    expect(result.email).toBeNull();
    expect(result.notes).toBeNull();
    expect("extra" in result).toBe(false);
  });

  it("4. Date 및 클래스 인스턴스 보존: Date 인스턴스는 plain object로 분해되지 않고 Date 객체 그대로 보존되어야 한다", () => {
    const testDate = new Date("2026-09-08T12:00:00Z");
    const input = {
      createdAt: testDate,
      staleField: undefined,
    };

    const result = stripUndefined(input);
    expect(result.createdAt).toBeInstanceOf(Date);
    expect(result.createdAt.getTime()).toBe(testDate.getTime());
    expect("staleField" in result).toBe(false);
  });

  it("5. 빈 객체: 빈 객체는 변경 없이 빈 객체로 반환되어야 한다", () => {
    const input = {};
    const result = stripUndefined(input);
    expect(result).toEqual({});
    expect(Object.keys(result)).toHaveLength(0);
  });

  it("6. 순환 참조 방어: 순환 참조가 존재해도 무한 루프 없이 안전하게 반환되어야 한다", () => {
    const input: Record<string, unknown> = {
      valid: "ok",
      bad: undefined,
    };
    input.self = input;

    const result = stripUndefined(input);
    expect((result as any).valid).toBe("ok");
    expect("bad" in (result as any)).toBe(false);
    expect((result as any).self).toBeDefined();
  });
});
