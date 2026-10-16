import { describe, it, expect, vi } from "vitest";
import { nextRequestKey } from "./useRequestKey";

describe("nextRequestKey", () => {
  it("generates a new key when prev is null", () => {
    const customUuid = vi.fn().mockReturnValue("uuid-1");
    const result = nextRequestKey(null, "fp-1", customUuid);
    expect(result).toEqual({ key: "uuid-1", fp: "fp-1" });
    expect(customUuid).toHaveBeenCalledTimes(1);
  });

  it("returns the same key and entry when fp matches", () => {
    const customUuid = vi.fn().mockReturnValue("uuid-2");
    const prev = { key: "uuid-1", fp: "fp-1" };
    const result = nextRequestKey(prev, "fp-1", customUuid);
    expect(result).toBe(prev);
    expect(result.key).toBe("uuid-1");
    expect(customUuid).not.toHaveBeenCalled();
  });

  it("generates a new key when fp changes", () => {
    const customUuid = vi.fn().mockReturnValue("uuid-2");
    const prev = { key: "uuid-1", fp: "fp-1" };
    const result = nextRequestKey(prev, "fp-2", customUuid);
    expect(result).toEqual({ key: "uuid-2", fp: "fp-2" });
    expect(customUuid).toHaveBeenCalledTimes(1);
  });

  it("uses crypto.randomUUID default generator when uuid is omitted", () => {
    const result = nextRequestKey(null, "fp-test");
    expect(typeof result.key).toBe("string");
    expect(result.key.length).toBeGreaterThan(0);
    expect(result.fp).toBe("fp-test");
  });
});
