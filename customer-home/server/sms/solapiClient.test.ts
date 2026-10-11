import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import { sendSolapi, generateSolapiAuthHeader } from "./solapiClient.js";

describe("solapiClient", () => {
  const apiKey = "key_".concat("123456789");
  const apiSecret = "sec_".concat("987654321_abcdef");

  it("generateSolapiAuthHeader creates exact HMAC SHA256 signature", () => {
    const dateStr = "2026-10-11T08:00:00.000Z";
    const saltStr = "salt_".concat("1234");

    const header = generateSolapiAuthHeader(apiKey, apiSecret, dateStr, saltStr);

    const expectedHmac = crypto
      .createHmac("sha256", apiSecret)
      .update(dateStr + saltStr)
      .digest("hex");

    expect(header).toBe(
      `HMAC-SHA256 apiKey=${apiKey}, date=${dateStr}, salt=${saltStr}, signature=${expectedHmac}`
    );
  });

  it("sendSolapi formats URL and numbers clean", async () => {
    let capturedUrl = "";
    let capturedOptions: any = null;

    const mockFetch = (async (url: string, options: any) => {
      capturedUrl = url;
      capturedOptions = options;
      return {
        ok: true,
        json: async () => ({
          groupInfo: { groupId: "G123", count: { registeredFailed: 0 } },
          messageList: [{ messageId: "M123" }],
          failedMessageList: [],
        }),
      } as any;
    }) as typeof fetch;

    const res = await sendSolapi(
      {
        apiKey,
        apiSecret,
        from: "010-1111-2222",
        to: "010-3333-4444",
        text: "테스트 문구",
      },
      {
        fetch: mockFetch,
        now: () => new Date("2026-10-11T08:00:00Z"),
        salt: () => "salt_999",
      }
    );

    expect(res).toEqual({ ok: true, messageId: "M123" });
    expect(capturedUrl).toBe("https://api.solapi.com/messages/v4/send-many/detail");
    const parsedBody = JSON.parse(capturedOptions.body);
    expect(parsedBody.messages[0].to).toBe("01033334444");
    expect(parsedBody.messages[0].from).toBe("01011112222");
    expect(parsedBody.messages[0].text).toBe("테스트 문구");
    expect(parsedBody.showMessageList).toBe(true);
  });

  it("sendSolapi handles HTTP 500 error without exposing secret or phone", async () => {
    const secretKey = "sec_".concat("500_secret_val");
    const mockFetch = (async () => {
      return {
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        json: async () => ({
          statusCode: 500,
          statusMessage: "Solapi 500 Error for 01012345678 and secret " + secretKey,
        }),
      } as any;
    }) as typeof fetch;

    const res = await sendSolapi(
      {
        apiKey: "k",
        apiSecret: secretKey,
        from: "01012345678",
        to: "01087654321",
        text: "hello",
      },
      { fetch: mockFetch }
    );

    expect(res.ok).toBe(false);
    expect(res.error).toBeDefined();
    expect(res.error).not.toContain(secretKey);
    expect(res.error).not.toContain("01012345678");
  });

  it("sendSolapi treats 2xx response with registeredFailed > 0 as failed without leaking PII", async () => {
    const mockFetch = (async () => {
      return {
        ok: true,
        json: async () => ({
          groupInfo: { count: { registeredFailed: 1 } },
          failedMessageList: [
            {
              to: "01012345678",
              from: "01099998888",
              statusCode: "INVALID_NUMBER",
              statusMessage: "수신번호 오류 01012345678",
            },
          ],
        }),
      } as any;
    }) as typeof fetch;

    const res = await sendSolapi(
      {
        apiKey: "k",
        apiSecret: "s",
        from: "01099998888",
        to: "01012345678",
        text: "test",
      },
      { fetch: mockFetch }
    );

    expect(res.ok).toBe(false);
    expect(res.error).not.toContain("01012345678");
  });

  it("sendSolapi treats missing response fields as UNEXPECTED_RESPONSE failure without SUCCESS", async () => {
    const mockFetch = (async () => {
      return {
        ok: true,
        json: async () => ({}),
      } as any;
    }) as typeof fetch;

    const res = await sendSolapi(
      {
        apiKey: "k",
        apiSecret: "s",
        from: "01011112222",
        to: "01033334444",
        text: "test",
      },
      { fetch: mockFetch }
    );

    expect(res.ok).toBe(false);
    expect(res.error).toContain("[UNEXPECTED_RESPONSE]");
    expect(res.messageId).toBeUndefined();
  });
});
