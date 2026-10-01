import React from "react";
import { render, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ReferralVerifier } from "./ReferralVerifier";
import { getAttribution, isReferralVerified } from "@/lib/attribution";

const mockValidateFetch = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      public: {
        validateReferral: {
          fetch: mockValidateFetch,
        },
      },
    }),
  },
}));

function createStorageMock(): Storage {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, val: string) => {
      store[key] = String(val);
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
    get length() {
      return Object.keys(store).length;
    },
    key: (i: number) => Object.keys(store)[i] ?? null,
  };
}

const mockLocalStorage = createStorageMock();
const mockSessionStorage = createStorageMock();
vi.stubGlobal("localStorage", mockLocalStorage);
vi.stubGlobal("sessionStorage", mockSessionStorage);
if (typeof window !== "undefined") {
  window.localStorage = mockLocalStorage;
  window.sessionStorage = mockSessionStorage;
}

describe("ReferralVerifier", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockValidateFetch.mockReset();
  });

  // ① 첫 방문: 저장소가 비어 있고 URL이 ?ref=GOODCODE일 때 렌더하면 fetch가 호출되고 검증 및 저장 완료
  it("첫 방문 시 URL의 추천 코드를 후보로 저장하고 검증을 완료한다", async () => {
    window.history.pushState({}, "", "/apply?ref=GOODCODE");
    mockValidateFetch.mockResolvedValue({ status: "valid" });

    render(<ReferralVerifier />);

    await waitFor(() => {
      expect(mockValidateFetch).toHaveBeenCalledWith({ code: "GOODCODE" });
      expect(isReferralVerified()).toBe(true);
      expect(getAttribution().referralCode).toBe("GOODCODE");
    });
  });

  // ② URL에 ref가 없고 저장소도 비어 있으면 fetch가 호출되지 않음
  it("URL에 ref가 없고 저장소도 비어 있으면 fetch가 호출되지 않는다", async () => {
    window.history.pushState({}, "", "/apply");

    render(<ReferralVerifier />);

    await new Promise((r) => setTimeout(r, 50));
    expect(mockValidateFetch).not.toHaveBeenCalled();
    expect(isReferralVerified()).toBe(false);
  });

  // ③ 목 fetch가 invalid를 돌려주면 isReferralVerified()는 false이고 음성 캐시 적용
  it("fetch가 invalid를 반환하면 검증 실패 및 음성 캐시가 적용되어 referralCode가 비어 있다", async () => {
    window.history.pushState({}, "", "/apply?ref=BADCODE");
    mockValidateFetch.mockResolvedValue({ status: "invalid" });

    render(<ReferralVerifier />);

    await waitFor(() => {
      expect(mockValidateFetch).toHaveBeenCalledWith({ code: "BADCODE" });
    });

    await waitFor(() => {
      expect(isReferralVerified()).toBe(false);
      expect(getAttribution().referralCode).toBeUndefined();
    });
  });

  // ④ React.StrictMode로 감싸 effect가 2번 실행되어도 useRef 가드로 fetch는 1번만 호출
  it("React.StrictMode로 인해 effect가 2번 실행되어도 fetch는 한 번만 호출된다", async () => {
    window.history.pushState({}, "", "/apply?ref=STRICTCODE");
    mockValidateFetch.mockResolvedValue({ status: "valid" });

    render(
      <React.StrictMode>
        <ReferralVerifier />
      </React.StrictMode>
    );

    await waitFor(() => {
      expect(mockValidateFetch).toHaveBeenCalledTimes(1);
      expect(mockValidateFetch).toHaveBeenCalledWith({ code: "STRICTCODE" });
    });
  });
});
