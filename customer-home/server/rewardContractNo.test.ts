import { describe, it, expect } from "vitest";
import {
  normalizeContractNo,
  contractNoKey,
  contractNoLast4,
} from "../shared/rewardContractNo.js";

describe("rewardContractNo", () => {
  it("normalizes contract numbers correctly with NFKC and special characters removed", () => {
    expect(normalizeContractNo("ab-12 34/56")).toBe("AB123456");
    expect(normalizeContractNo("ＡＢ１２３４５６")).toBe("AB123456");
    expect(normalizeContractNo("AB‐123–456")).toBe("AB123456");
  });

  it("rejects strings shorter than 6 or longer than 30 characters", () => {
    expect(normalizeContractNo("12345")).toBeNull();
    const str31 = "A".repeat(31);
    expect(normalizeContractNo(str31)).toBeNull();
    const str30 = "A".repeat(30);
    expect(normalizeContractNo(str30)).toBe(str30);
  });

  it("handles empty or non-string inputs", () => {
    expect(normalizeContractNo("")).toBeNull();
    expect(normalizeContractNo(null as any)).toBeNull();
    expect(normalizeContractNo(undefined as any)).toBeNull();
  });

  it("derives deterministic sha256 32-character keys without slashes", () => {
    const key1 = contractNoKey("AB123456");
    const key2 = contractNoKey("AB123456");
    const key3 = contractNoKey("XY987654");

    expect(key1).toBe(key2);
    expect(key1).not.toBe(key3);
    expect(key1).toHaveLength(32);
    expect(key1).not.toContain("/");
  });

  it("extracts last 4 characters", () => {
    expect(contractNoLast4("AB123456")).toBe("3456");
    expect(contractNoLast4("123456")).toBe("3456");
  });
});
