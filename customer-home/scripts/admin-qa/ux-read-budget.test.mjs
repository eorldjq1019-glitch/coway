import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  getUxReads,
  resetUxReadsCollector,
  resetRouteReads,
  recordRouteReads,
} from "./ux-read-budget.mjs";

describe("ux-read-budget", () => {
  beforeEach(() => {
    resetUxReadsCollector();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    resetUxReadsCollector();
    vi.restoreAllMocks();
  });

  it("only calls reset when vp is pc and theme is light", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    // Should not call for m375
    await resetRouteReads("http://localhost:3002", "m375", "light");
    expect(fetchMock).not.toHaveBeenCalled();

    // Should not call for dark theme
    await resetRouteReads("http://localhost:3002", "pc", "dark");
    expect(fetchMock).not.toHaveBeenCalled();

    // Should call for pc and light
    await resetRouteReads("http://localhost:3002", "pc", "light");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3002/api/__qa/reads/reset", {
      method: "POST",
    });
  });

  it("only records reads when vp is pc and theme is light", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        total: 42,
        byCollection: { customers: 30, orders: 12 },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    // Should not record for m375
    await recordRouteReads("http://localhost:3002", "m375", "light", "/admin/customers");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(getUxReads()).toEqual({});

    // Should not record for dark theme
    await recordRouteReads("http://localhost:3002", "pc", "dark", "/admin/customers");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(getUxReads()).toEqual({});

    // Should record for pc and light
    await recordRouteReads("http://localhost:3002", "pc", "light", "/admin/customers");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3002/api/__qa/reads");

    expect(getUxReads()).toEqual({
      "/admin/customers": {
        total: 42,
        byCollection: { customers: 30, orders: 12 },
      },
    });

    // Reset collector
    resetUxReadsCollector();
    expect(getUxReads()).toEqual({});
  });

  it("handles fetch failure gracefully", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("Network error"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(resetRouteReads("http://localhost:3002", "pc", "light")).resolves.not.toThrow();
    await expect(recordRouteReads("http://localhost:3002", "pc", "light", "/admin")).resolves.not.toThrow();
    expect(getUxReads()).toEqual({});
  });
});
