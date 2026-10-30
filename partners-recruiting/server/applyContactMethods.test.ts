import { describe, expect, it, vi } from "vitest";
import { readEnabledContactMethods, assertContactMethodEnabled } from "./applyContactMethods.js";

describe("applyContactMethods", () => {
  describe("readEnabledContactMethods", () => {
    it("returns all three methods for missing, invalid json, empty array, or unknown values only", async () => {
      expect(await readEnabledContactMethods(async () => undefined)).toEqual(["전화", "문자 메시지", "카카오톡"]);
      expect(await readEnabledContactMethods(async () => "invalid json")).toEqual(["전화", "문자 메시지", "카카오톡"]);
      expect(await readEnabledContactMethods(async () => "[]")).toEqual(["전화", "문자 메시지", "카카오톡"]);
      expect(await readEnabledContactMethods(async () => JSON.stringify(["팩스"]))).toEqual(["전화", "문자 메시지", "카카오톡"]);
    });

    it("returns valid sorted subset when configured", async () => {
      expect(await readEnabledContactMethods(async () => JSON.stringify(["카카오톡"]))).toEqual(["카카오톡"]);
      expect(await readEnabledContactMethods(async () => JSON.stringify(["카카오톡", "전화"]))).toEqual(["전화", "카카오톡"]);
    });
  });

  describe("assertContactMethodEnabled", () => {
    it("throws BAD_REQUEST when method is disabled", async () => {
      const getSetting = async () => JSON.stringify(["카카오톡"]);
      await expect(assertContactMethodEnabled("전화", getSetting)).rejects.toThrow(
        "선택할 수 없는 연락 방법입니다. 다시 선택해 주세요."
      );
    });

    it("passes when method is enabled", async () => {
      const getSetting = async () => JSON.stringify(["카카오톡"]);
      await expect(assertContactMethodEnabled("카카오톡", getSetting)).resolves.not.toThrow();
    });

    it("passes (fail-open) when reading setting throws", async () => {
      const getSetting = vi.fn().mockRejectedValue(new Error("DB read error"));
      await expect(assertContactMethodEnabled("전화", getSetting)).resolves.not.toThrow();
    });
  });
});
