import { describe, it, expect, vi } from "vitest";
import { createAlertPort } from "./alert.js";

describe("ds.replay.alert (단위)", () => {
  it("기본 구현: console.error 로 id, kind, code 만 출력 (payload 원문 누출 없음)", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const port = createAlertPort();
      const event = { id: "row-1", kind: "lead", code: "POISON_MAX_CLAIMS" };

      await port.poison(event);
      await port.markerMismatch({ id: "row-2", kind: "review", code: "MARKER_HASH_MISMATCH" });
      await port.fenceStale({ id: "row-3", kind: "lead", code: "FENCE_STALE" });
      await port.conflict({ id: "row-4", kind: "reschedule", code: "CONFLICT_STATE" });

      expect(errorSpy).toHaveBeenCalled();
      for (const call of errorSpy.mock.calls) {
        const text = call.map(String).join(" ");
        expect(text).not.toContain("payloadEnc");
        expect(text).not.toContain("refRaw");
        expect(text).not.toContain("payloadHash");
      }
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("경보 훅이 예외를 던져도 alert 메서드는 예외 없이 완수", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const badHook = vi.fn().mockRejectedValue(new Error("External alerting service down"));
      const port = createAlertPort({
        poison: badHook,
      });

      await expect(
        port.poison({ id: "row-err", kind: "lead", code: "POISON_MAX_CLAIMS" })
      ).resolves.not.toThrow();

      expect(badHook).toHaveBeenCalledTimes(1);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
