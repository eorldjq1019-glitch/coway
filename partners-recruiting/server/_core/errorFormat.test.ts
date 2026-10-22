import { describe, expect, it, vi, afterEach } from "vitest";
import { formatTrpcError, VALIDATION_ERR_MSG } from "./errorFormat.js";
import { appRouter } from "../routers.js";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import type { TrpcContext } from "./context.js";

vi.mock("../db/frontendContent.js", () => ({
  listPublicHeroSlides: vi.fn(), listPublicCareerCards: vi.fn(),
}));

vi.mock("../db.js", () => ({
  getSetting: vi.fn().mockResolvedValue(""),
  listContent: vi.fn(), createAppNotification: vi.fn(), createConsultation: vi.fn(),
  getCampaign: vi.fn(), getConsultationCompletion: vi.fn(), getCustomerPortal: vi.fn(),
  getLeadSurvey: vi.fn(), queueLeadAutomations: vi.fn(), recordTrackingEvent: vi.fn(),
  submitLeadSurvey: vi.fn(), toggleOnboardingTask: vi.fn(),
}));

vi.mock("../db/settingsConfig.js", () => ({
  getRecruitingClaims: vi.fn().mockResolvedValue(null),
  getBusinessInfo: vi.fn().mockResolvedValue({ companyName: "Coway" }),
  getCommissionConfig: vi.fn().mockResolvedValue({ perUnitKrw: 50000 }),
  getCommissionTable: vi.fn().mockResolvedValue(null),
}));

vi.mock("./monitoring.js", () => ({ captureServerError: vi.fn() }));

describe("formatTrpcError 순수 함수 테스트", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const baseShape = {
    message: "Original message",
    code: -32600,
    data: {
      code: "BAD_REQUEST",
      httpStatus: 400,
      path: "test.path",
    },
  };

  it("NODE_ENV=production, BAD_REQUEST, zod issues -> 한국어 문구 및 invalidFields 반환, 기존 data 필드 보존", () => {
    vi.stubEnv("NODE_ENV", "production");
    const error = {
      code: "BAD_REQUEST",
      cause: {
        issues: [
          { path: ["code"] },
          { path: ["items", 0, "name"] },
          { path: ["code"] },
        ],
      },
    };
    const res = formatTrpcError(baseShape, error);
    expect(res.message).toBe(VALIDATION_ERR_MSG);
    expect(res.data.invalidFields).toEqual(["code", "items.0.name"]);
    expect(res.data.code).toBe("BAD_REQUEST");
    expect(res.data.httpStatus).toBe(400);
    expect(res.data.path).toBe("test.path");
  });

  it("NODE_ENV=test -> production과 동일하게 일반 문구 및 invalidFields 반환", () => {
    vi.stubEnv("NODE_ENV", "test");
    const error = {
      code: "BAD_REQUEST",
      cause: {
        issues: [{ path: ["fieldA"] }],
      },
    };
    const res = formatTrpcError(baseShape, error);
    expect(res.message).toBe(VALIDATION_ERR_MSG);
    expect(res.data.invalidFields).toEqual(["fieldA"]);
  });

  it("NODE_ENV=development -> shape 그대로 유지(원문 유지, invalidFields 없음)", () => {
    vi.stubEnv("NODE_ENV", "development");
    const error = {
      code: "BAD_REQUEST",
      cause: {
        issues: [{ path: ["code"] }],
      },
    };
    const res = formatTrpcError(baseShape, error);
    expect(res.message).toBe("Original message");
    expect(res.data.invalidFields).toBeUndefined();
  });

  it("BAD_REQUEST 인데 cause 없거나 issues 없는 직접 던진 오류 -> 그대로 유지", () => {
    vi.stubEnv("NODE_ENV", "production");
    const errWithoutCause = { code: "BAD_REQUEST" };
    const res1 = formatTrpcError(baseShape, errWithoutCause);
    expect(res1.message).toBe("Original message");
    expect(res1.data.invalidFields).toBeUndefined();

    const errWithPlainError = { code: "BAD_REQUEST", cause: new Error("x") };
    const res2 = formatTrpcError(baseShape, errWithPlainError);
    expect(res2.message).toBe("Original message");
    expect(res2.data.invalidFields).toBeUndefined();
  });

  it("UNAUTHORIZED, TOO_MANY_REQUESTS에 issues가 있어도 그대로 유지", () => {
    vi.stubEnv("NODE_ENV", "production");
    const unauthedShape = {
      ...baseShape,
      message: "인증이 필요합니다.",
      data: { code: "UNAUTHORIZED", httpStatus: 401, path: "auth.me" },
    };
    const errUnauth = {
      code: "UNAUTHORIZED",
      cause: { issues: [{ path: ["x"] }] },
    };
    const res1 = formatTrpcError(unauthedShape, errUnauth);
    expect(res1.message).toBe("인증이 필요합니다.");
    expect(res1.data.invalidFields).toBeUndefined();

    const rateLimitShape = {
      ...baseShape,
      message: "요청이 너무 많습니다.",
      data: { code: "TOO_MANY_REQUESTS", httpStatus: 429, path: "public.query" },
    };
    const errRateLimit = {
      code: "TOO_MANY_REQUESTS",
      cause: { issues: [{ path: ["x"] }] },
    };
    const res2 = formatTrpcError(rateLimitShape, errRateLimit);
    expect(res2.message).toBe("요청이 너무 많습니다.");
    expect(res2.data.invalidFields).toBeUndefined();
  });

  it("NODE_ENV=production, 검증 실패 시 stack 제거 확인", () => {
    vi.stubEnv("NODE_ENV", "production");
    const shapeWithStack = { ...baseShape, data: { ...baseShape.data, stack: "TRPCError: [raw zod text]" } };
    const res = formatTrpcError(shapeWithStack, { code: "BAD_REQUEST", cause: { issues: [{ path: ["a"] }] } });
    expect(res.message).toBe(VALIDATION_ERR_MSG);
    expect(res.data.invalidFields).toEqual(["a"]);
    expect((res.data as { stack?: unknown }).stack).toBeUndefined();
    expect("stack" in res.data).toBe(false);
  });

  it("운영 모드: 일반 Error(FAILED_PRECONDITION 등) 자동 래핑 시 표준 문구로 대체 및 stack 제거", () => {
    vi.stubEnv("NODE_ENV", "production");
    const internalErr = new Error("9 FAILED_PRECONDITION: The query requires an index. https://console.firebase.google.com/...");
    const autoWrappedError = {
      code: "INTERNAL_SERVER_ERROR",
      message: internalErr.message,
      stack: internalErr.stack,
      cause: internalErr,
    };
    const shapeWithStack = {
      message: internalErr.message,
      code: -32603,
      data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500, path: "test.path", stack: internalErr.stack },
    };
    const res = formatTrpcError(shapeWithStack, autoWrappedError);
    expect(res.message).toBe("일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    expect(res.message).not.toContain("FAILED_PRECONDITION");
    expect(res.message).not.toContain("https://");
    expect(res.message).not.toContain("index");
    expect((res.data as { stack?: unknown }).stack).toBeUndefined();
  });

  it("운영 모드: 명시적 TRPCError(INTERNAL_SERVER_ERROR) 안내문구는 원문 유지", () => {
    vi.stubEnv("NODE_ENV", "production");
    const explicitWithoutCause = {
      code: "INTERNAL_SERVER_ERROR",
      message: "예약 겹침 검사 상한",
      stack: "TRPCError: 예약 겹침 검사 상한\n    at ...",
      cause: undefined,
    };
    const res1 = formatTrpcError({ message: "예약 겹침 검사 상한", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } }, explicitWithoutCause);
    expect(res1.message).toBe("예약 겹침 검사 상한");

    const causeErr = new Error("내부");
    const explicitWithCause = {
      code: "INTERNAL_SERVER_ERROR",
      message: "명시 안내",
      stack: "TRPCError: 명시 안내\n    at ...",
      cause: causeErr,
    };
    const res2 = formatTrpcError({ message: "명시 안내", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } }, explicitWithCause);
    expect(res2.message).toBe("명시 안내");
  });

  it("개발 모드(NODE_ENV=development): 일반 Error 자동 래핑 시에도 원문 메시지 및 stack 보존", () => {
    vi.stubEnv("NODE_ENV", "development");
    const internalErr = new Error("9 FAILED_PRECONDITION: The query requires an index. https://console.firebase.google.com/...");
    const autoWrappedError = {
      code: "INTERNAL_SERVER_ERROR",
      message: internalErr.message,
      stack: internalErr.stack,
      cause: internalErr,
    };
    const shapeWithStack = {
      message: internalErr.message,
      code: -32603,
      data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500, path: "test.path", stack: internalErr.stack },
    };
    const res = formatTrpcError(shapeWithStack, autoWrappedError);
    expect(res.message).toBe(internalErr.message);
    expect((res.data as { stack?: unknown }).stack).toBe(internalErr.stack);
  });
});

describe("tRPC 어댑터 errorFormatter 연결(wiring) 테스트", () => {
  it("입력 검증 실패 시 400 상태코드 및 필터링된 에러 반환", async () => {
    const req = new Request(
      "http://localhost/api/trpc/public.content?input=" +
        encodeURIComponent(JSON.stringify({ json: { type: 123 } }))
    );

    const res = await fetchRequestHandler({
      endpoint: "/api/trpc",
      req,
      router: appRouter,
      createContext: async () =>
        ({ user: null, req: { headers: {} }, res: {} } as unknown as TrpcContext),
    });

    expect(res.status).toBe(400);
    const bodyText = await res.text();
    const parsed = JSON.parse(bodyText) as {
      error?: {
        json?: {
          message?: string;
          data?: { invalidFields?: string[] };
        };
      };
    };

    expect(parsed.error?.json?.message).toBe(VALIDATION_ERR_MSG);
    expect(parsed.error?.json?.data?.invalidFields).toEqual(["type"]);
    expect(bodyText).not.toContain("too_small");
    expect(bodyText).not.toContain("invalid_value");
    expect(bodyText).not.toContain('"values"');
  });

  it("존재하지 않는 경로 호출 시 NOT_FOUND 원문 보존", async () => {
    const req = new Request("http://localhost/api/trpc/nonExistent.procedure");

    const res = await fetchRequestHandler({
      endpoint: "/api/trpc",
      req,
      router: appRouter,
      createContext: async () =>
        ({ user: null, req: { headers: {} }, res: {} } as unknown as TrpcContext),
    });

    expect(res.status).toBe(404);
    const bodyText = await res.text();
    const parsed = JSON.parse(bodyText) as {
      error?: {
        json?: {
          message?: string;
          data?: { code?: string };
        };
      };
    };
    expect(parsed.error?.json?.data?.code).toBe("NOT_FOUND");
    expect(parsed.error?.json?.message).toContain("No procedure found on path");
  });
});
