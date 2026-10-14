import { describe, it, expect, vi, beforeEach } from "vitest";
import { createAppHeaders, createAppClient } from "./createAppClient";
import { COOKIE_NAME } from "@shared/const";

const mockGetFirebase = vi.fn();

vi.mock("./firebase", () => ({
  getFirebase: () => mockGetFirebase(),
}));

describe("createAppClient & createAppHeaders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it("admin 모드 headers()는 Firebase idToken이 있을 때 Bearer 헤더를 반환한다", async () => {
    mockGetFirebase.mockResolvedValue({
      auth: {
        currentUser: {
          getIdToken: vi.fn().mockResolvedValue("mock-firebase-token-123"),
        },
      },
    });

    const headers = await createAppHeaders("admin");
    expect(mockGetFirebase).toHaveBeenCalledTimes(1);
    expect(headers).toEqual({
      Authorization: "Bearer mock-firebase-token-123",
    });
  });

  it("customer 모드는 Firebase를 전혀 호출하지 않는다", async () => {
    const headers = await createAppHeaders("customer");
    expect(mockGetFirebase).not.toHaveBeenCalled();
    expect(headers).toEqual({});
  });

  it("admin 모드에서 Firebase 토큰이 없을 때 manus-cookie sessionStorage 대체 동작", async () => {
    mockGetFirebase.mockResolvedValue({
      auth: { currentUser: null },
    });
    sessionStorage.setItem("manus-cookie", `${COOKIE_NAME}=fallback-session-token-admin; Path=/`);

    const headers = await createAppHeaders("admin");
    expect(headers).toEqual({
      Authorization: "Bearer fallback-session-token-admin",
    });
  });

  it("customer 모드에서 manus-cookie sessionStorage 대체 동작", async () => {
    sessionStorage.setItem("manus-cookie", `${COOKIE_NAME}=fallback-session-token-customer; Path=/`);

    const headers = await createAppHeaders("customer");
    expect(mockGetFirebase).not.toHaveBeenCalled();
    expect(headers).toEqual({
      Authorization: "Bearer fallback-session-token-customer",
    });
  });

  it("createAppClient initializes queryClient and trpcClient", () => {
    const client = createAppClient("customer");
    expect(client.queryClient).toBeDefined();
    expect(client.trpcClient).toBeDefined();
  });
});
