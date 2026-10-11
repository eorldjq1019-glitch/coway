import { describe, it, expect } from "vitest";
import { categoryLabel } from "./adminCategoryLabels";

describe("categoryLabel", () => {
  it("known English codes return Korean names", () => {
    expect(categoryLabel("water-purifier")).toBe("정수기");
    expect(categoryLabel("purifier")).toBe("정수기");
    expect(categoryLabel("air-purifier")).toBe("공기청정기");
    expect(categoryLabel("dehumidifier")).toBe("제습기");
    expect(categoryLabel("purifier-stand")).toBe("정수기 받침대");
  });

  it("already Korean input passes through untouched", () => {
    expect(categoryLabel("정수기")).toBe("정수기");
    expect(categoryLabel("공기청정기")).toBe("공기청정기");
    expect(categoryLabel("비데")).toBe("비데");
  });

  it("unknown code returns original value", () => {
    expect(categoryLabel("unknown-code")).toBe("unknown-code");
    expect(categoryLabel("custom-123")).toBe("custom-123");
  });

  it("falsy value returns empty string", () => {
    expect(categoryLabel("")).toBe("");
  });
});
