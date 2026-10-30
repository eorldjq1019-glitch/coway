import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getAttribution } from "./attribution";
import { ATTRIBUTION_KEY } from "./attributionShared";

describe("PL-MF1 fbclid attribution", () => {
  let storageMap: Map<string, string>;
  let mockLocalStorage: {
    getItem: (key: string) => string | null;
    setItem: (key: string, val: string) => void;
    removeItem: (key: string) => void;
  };

  function setLocationSearch(search: string) {
    vi.stubGlobal("window", { location: { search } });
  }

  beforeEach(() => {
    storageMap = new Map<string, string>();
    mockLocalStorage = {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, val: string) => {
        storageMap.set(key, val);
      },
      removeItem: (key: string) => {
        storageMap.delete(key);
      },
    };
    vi.stubGlobal("localStorage", mockLocalStorage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("(a) ?fbclid=abc 만 → utmSource 'meta', utmMedium 'paid_social'", () => {
    setLocationSearch("?fbclid=abc");
    const result = getAttribution();

    expect(result.utmSource).toBe("meta");
    expect(result.utmMedium).toBe("paid_social");
    expect(result.utmCampaign).toBeUndefined();
  });

  it("(b) ?utm_source=instagram&fbclid=abc → utmSource 'instagram', utmMedium 은 들어온 값 그대로", () => {
    setLocationSearch("?utm_source=instagram&fbclid=abc");
    const result = getAttribution();

    expect(result.utmSource).toBe("instagram");
    expect(result.utmMedium).toBeUndefined();
  });

  it("(c) fbclid 없음 → 지금과 같음", () => {
    setLocationSearch("?utm_source=blog&utm_medium=cpc");
    const result = getAttribution();

    expect(result.utmSource).toBe("blog");
    expect(result.utmMedium).toBe("cpc");
  });

  it("(d) fbclid 값 자체는 어디에도 저장·전송하지 않는다 (반환 객체·localStorage 에 'abc' 없음)", () => {
    setLocationSearch("?fbclid=abc");
    const result = getAttribution();

    expect(JSON.stringify(result)).not.toContain("abc");
    const stored = storageMap.get(ATTRIBUTION_KEY);
    expect(stored).toBeDefined();
    expect(stored).not.toContain("abc");
  });
});
