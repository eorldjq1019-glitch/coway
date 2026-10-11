import { describe, it, expect, vi } from "vitest";
import { sendAligo } from "./aligoClient.js";

describe("aligoClient sendAligo", () => {
  const fakeKey = "k_".concat("a".repeat(32));
  const fakeUserId = "coway_user";
  const fakeFrom = "010-1234-5678";
  const fakeTo = "010-9876-5432";
  const fakeText = "안녕하세요 알리고 테스트입니다.";

  it("sends request with correct URL, Content-Type, and form-urlencoded body params", async () => {
    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;

    const mockFetch = vi.fn(async (url: any, init?: any) => {
      capturedUrl = String(url);
      capturedInit = init;
      return {
        ok: true,
        json: async () => ({
          result_code: 1,
          message: "success",
          msg_id: 123456,
          success_cnt: 1,
          error_cnt: 0,
          msg_type: "SMS",
        }),
      } as any;
    });

    const res = await sendAligo(
      {
        apiKey: fakeKey,
        userId: fakeUserId,
        from: fakeFrom,
        to: fakeTo,
        text: fakeText,
        msgType: "SMS",
      },
      { fetch: mockFetch }
    );

    expect(res).toEqual({ ok: true, messageId: "123456" });
    expect(capturedUrl).toBe("https://apis.aligo.in/send/");
    expect(capturedInit?.method).toBe("POST");
    expect((capturedInit?.headers as any)["Content-Type"]).toBe(
      "application/x-www-form-urlencoded"
    );

    const bodyParams = new URLSearchParams(capturedInit?.body as string);
    expect(bodyParams.get("key")).toBe(fakeKey);
    expect(bodyParams.get("user_id")).toBe(fakeUserId);
    expect(bodyParams.get("sender")).toBe("01012345678");
    expect(bodyParams.get("receiver")).toBe("01098765432");
    expect(bodyParams.get("msg")).toBe(fakeText);
    expect(bodyParams.get("msg_type")).toBe("SMS");
    expect(bodyParams.has("testmode_yn")).toBe(false);
  });

  it("appends testmode_yn=Y when testMode is true", async () => {
    let capturedBody = "";
    const mockFetch = vi.fn(async (_url: any, init?: any) => {
      capturedBody = String(init?.body);
      return {
        ok: true,
        json: async () => ({
          result_code: 1,
          message: "success",
          msg_id: 789,
          success_cnt: 1,
          error_cnt: 0,
        }),
      } as any;
    });

    const res = await sendAligo(
      {
        apiKey: fakeKey,
        userId: fakeUserId,
        from: fakeFrom,
        to: fakeTo,
        text: fakeText,
        testMode: true,
      },
      { fetch: mockFetch }
    );

    expect(res.ok).toBe(true);
    const bodyParams = new URLSearchParams(capturedBody);
    expect(bodyParams.get("testmode_yn")).toBe("Y");
  });

  it("returns ok:true with String(msg_id) when result_code is '1' (string)", async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        result_code: "1",
        message: "success",
        msg_id: 99999,
        success_cnt: 1,
        error_cnt: 0,
      }),
    } as any));

    const res = await sendAligo(
      {
        apiKey: fakeKey,
        userId: fakeUserId,
        from: fakeFrom,
        to: fakeTo,
        text: fakeText,
      },
      { fetch: mockFetch }
    );

    expect(res).toEqual({ ok: true, messageId: "99999" });
  });

  it("returns ok:false with sanitized error when result_code is -101", async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        result_code: -101,
        message: `인증오류입니다. key=${fakeKey} phone=01012345678`,
      }),
    } as any));

    const res = await sendAligo(
      {
        apiKey: fakeKey,
        userId: fakeUserId,
        from: fakeFrom,
        to: fakeTo,
        text: fakeText,
      },
      { fetch: mockFetch }
    );

    expect(res.ok).toBe(false);
    expect(res.error).toBe("[-101] 인증오류입니다. key=*** phone=***");
    expect(res.error).not.toContain(fakeKey);
    expect(res.error).not.toContain("01012345678");
  });

  it("returns ok:false when success_cnt is 0", async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        result_code: 1,
        message: "건수 부족",
        msg_id: 111,
        success_cnt: 0,
        error_cnt: 1,
      }),
    } as any));

    const res = await sendAligo(
      {
        apiKey: fakeKey,
        userId: fakeUserId,
        from: fakeFrom,
        to: fakeTo,
        text: fakeText,
      },
      { fetch: mockFetch }
    );

    expect(res.ok).toBe(false);
    expect(res.error).toBe("[1] 건수 부족");
  });

  it("returns UNEXPECTED_RESPONSE when response json is broken or invalid", async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => {
        throw new Error("Invalid JSON");
      },
    } as any));

    const res = await sendAligo(
      {
        apiKey: fakeKey,
        userId: fakeUserId,
        from: fakeFrom,
        to: fakeTo,
        text: fakeText,
      },
      { fetch: mockFetch }
    );

    expect(res.ok).toBe(false);
    expect(res.error).toBe("[UNEXPECTED_RESPONSE] 발송 결과를 확인할 수 없습니다");
  });

  it("returns ok:false on fetch network throw without leaking secrets", async () => {
    const mockFetch = vi.fn(async () => {
      throw new Error(`Connection timeout with key ${fakeKey} to 01098765432`);
    });

    const res = await sendAligo(
      {
        apiKey: fakeKey,
        userId: fakeUserId,
        from: fakeFrom,
        to: fakeTo,
        text: fakeText,
      },
      { fetch: mockFetch }
    );

    expect(res.ok).toBe(false);
    expect(res.error).toContain("[NETWORK_ERROR]");
    expect(res.error).not.toContain(fakeKey);
    expect(res.error).not.toContain("01098765432");
  });
});
