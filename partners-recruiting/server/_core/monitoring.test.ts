import { describe, it, expect, vi, beforeEach } from "vitest";

const mockInit = vi.fn();
const mockWithScope = vi.fn((fn: (scope: any) => void) => {
  const scope = {
    setExtras: vi.fn(),
  };
  fn(scope);
});
const mockCaptureException = vi.fn();

vi.mock("@sentry/node", () => ({
  init: (...args: any[]) => mockInit(...args),
  withScope: (fn: any) => mockWithScope(fn),
  captureException: (...args: any[]) => mockCaptureException(...args),
}));

describe("server Sentry scrubServerEvent (PL-B7c-5)", () => {
  beforeEach(() => {
    vi.resetModules();
    mockInit.mockClear();
    mockWithScope.mockClear();
    mockCaptureException.mockClear();
    delete process.env.SENTRY_DSN;
  });

  it("Sentry.init 이 받은 옵션에 beforeSend, beforeSendTransaction 둘 다 scrubServerEvent 가 바인딩된다", async () => {
    process.env.SENTRY_DSN = "https://mock@sentry.io/12345";
    const { scrubServerEvent } = await import("./monitoring.js");

    expect(mockInit).toHaveBeenCalledTimes(1);
    const initOpts = mockInit.mock.calls[0][0];
    expect(initOpts.beforeSend).toBe(scrubServerEvent);
    expect(initOpts.beforeSendTransaction).toBe(scrubServerEvent);
  });

  it("토큰 경로 URL, 인코딩된 토큰 URL, 변형/깨진 인코딩 토큰 쿼리 처리 (예외 없이 SECRET 제거)", async () => {
    const { scrubServerEvent } = await import("./monitoring.js");

    const event = {
      transaction: "/partner/p/SECRET_ROUTE_TOKEN",
      request: {
        url: "https://coway.com/partner%2Fp%2FSECRET_ENCODED_TOKEN",
        query_string: "?%74oken=SECRET1&bad=%ZZ",
      },
      extra: {
        doubleEncoded: "?%2574oken=SECRET2",
        malformedUtf8: "%E0%A4%74oken=SECRET3",
      },
    };

    const result = scrubServerEvent(event);
    const jsonStr = JSON.stringify(result);

    expect(jsonStr).not.toContain("SECRET_ROUTE_TOKEN");
    expect(jsonStr).not.toContain("SECRET_ENCODED_TOKEN");
    expect(jsonStr).not.toContain("SECRET1");
    expect(jsonStr).not.toContain("SECRET2");
    expect(jsonStr).not.toContain("SECRET3");
  });

  it("request.headers, extra, contexts 에서 민감 키([redacted]) 및 중첩 처리, 비민감 키 보존", async () => {
    const { scrubServerEvent } = await import("./monitoring.js");

    const event = {
      request: {
        headers: {
          "x-customer-phone": "010-1234-5678",
          "content-type": "application/json",
        },
      },
      extra: {
        phone: "010-1234-5678",
        step: "submit",
      },
      contexts: {
        form: {
          customerPhone: "010-1234-5678",
          status: "pending",
        },
      },
    };

    const result = scrubServerEvent(event);
    expect(result.request.headers["x-customer-phone"]).toBe("[redacted]");
    expect(result.request.headers["content-type"]).toBe("application/json");
    expect(result.extra.phone).toBe("[redacted]");
    expect(result.extra.step).toBe("submit");
    expect(result.contexts.form.customerPhone).toBe("[redacted]");
    expect(result.contexts.form.status).toBe("pending");

    const jsonStr = JSON.stringify(result);
    expect(jsonStr).not.toContain("010-1234-5678");
  });

  it("메시지 안 다양한 전화번호(01012345678, +82 10-1234-5678, +821012345678) 마스킹", async () => {
    const { scrubServerEvent } = await import("./monitoring.js");

    const p1 = "01012345678";
    const p2 = "+82 10-1234-5678";
    const p3 = "+821012345678";

    const event = {
      message: `User phone: ${p1}, alt: ${p2}, intl: ${p3}`,
    };

    const result = scrubServerEvent(event);
    const jsonStr = JSON.stringify(result);

    expect(jsonStr).not.toContain(p1);
    expect(jsonStr).not.toContain(p2);
    expect(jsonStr).not.toContain(p3);
    expect(result.message).toContain("***");
  });

  it("stack trace frame filename, breadcrumb data.url 안의 토큰 경로 마스킹", async () => {
    const { scrubServerEvent } = await import("./monitoring.js");

    const token1 = "secret-stack-tok-111";
    const token2 = "secret-bread-tok-222";

    const event = {
      exception: {
        values: [
          {
            value: "error",
            stacktrace: {
              frames: [{ filename: `/my-consultation/${token1}` }],
            },
          },
        ],
      },
      breadcrumbs: [
        {
          message: "Navigated",
          data: {
            url: `https://coway.com/partner/p/${token2}`,
          },
        },
      ],
    };

    const result = scrubServerEvent(event);
    const jsonStr = JSON.stringify(result);

    expect(jsonStr).not.toContain(token1);
    expect(jsonStr).not.toContain(token2);
    expect(result.exception.values[0].stacktrace.frames[0].filename).toBe("/my-consultation/:token");
    expect(result.breadcrumbs[0].data.url).toBe("https://coway.com/partner/p/:token");
  });

  it("순환 참조 객체가 있어도 예외 없이 안전하게 처리된다", async () => {
    const { scrubServerEvent } = await import("./monitoring.js");

    const circular: any = { step: "submit" };
    circular.self = circular;

    const event = {
      extra: circular,
    };

    expect(() => scrubServerEvent(event)).not.toThrow();
  });
});
