import { describe, it, expect, vi, beforeEach } from "vitest";
import { systemConfigRouter } from "./systemConfig.js";
import { isServerSecretKey, listPublicSystemConfigs } from "../db/admin.systemConfig.js";

const mockConfigStore = new Map<string, any>();
const mockAuditLogs: any[] = [];

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "systemConfigs" || colName === "systemConfigurations") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({
              exists: mockConfigStore.has(docId),
              data: () => mockConfigStore.get(docId),
            })),
            set: vi.fn(async (data: any) => {
              mockConfigStore.set(docId, data);
            }),
          })),
          where: vi.fn((field: string, _op: string, val: any) => ({
            get: vi.fn(async () => {
              const entries = Array.from(mockConfigStore.entries());
              const filtered = entries.filter(([_, d]) => d[field] === val);
              return {
                docs: filtered.map(([id, d]) => ({
                  id,
                  data: () => d,
                })),
              };
            }),
          })),
        };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })),
      };
    }),
  },
}));

vi.mock("../db.js", () => ({
  createAuditLog: vi.fn(async (payload: any) => {
    mockAuditLogs.push(payload);
  }),
}));

describe("systemConfigRouter — Scale Thresholds Management", () => {
  beforeEach(() => {
    mockConfigStore.clear();
    mockAuditLogs.length = 0;
    vi.clearAllMocks();
  });

  const presidentCtx: any = {
    user: { id: "p-1", openId: "pres-1", role: "president", email: "pres@coway.test" },
  };
  const managerCtx: any = {
    user: { id: "m-1", openId: "mgr-1", role: "manager", email: "mgr@coway.test" },
  };

  it("1. getScaleThresholds: 설정이 없을 때 코드 기본값 반환", async () => {
    const caller = systemConfigRouter.createCaller(managerCtx);
    const res = await caller.getScaleThresholds();
    expect(res.errorsWarn).toBe(3000);
    expect(res.errorsSentry).toBe(4500);
    expect(res.visitorsWarn).toBe(8000);
    expect(res.errorsMax).toBe(5000);
    expect(res.visitorsMax).toBe(10000);
  });

  it("2. updateScaleThresholds: 사장님 권한으로 정상 저장 및 감사로그 기록", async () => {
    const caller = systemConfigRouter.createCaller(presidentCtx);
    const validPayload = {
      errorsWarn: 2500,
      errorsSentry: 4000,
      visitorsWarn: 7500,
      errorsMax: 6000,
      visitorsMax: 12000,
    };

    const res = await caller.updateScaleThresholds(validPayload);
    expect(res.success).toBe(true);

    const saved = mockConfigStore.get("scaleThresholds");
    expect(saved.errorsWarn).toBe(2500);
    expect(saved.errorsSentry).toBe(4000);

    expect(mockAuditLogs).toHaveLength(1);
    expect(mockAuditLogs[0].action).toBe("scale.thresholds_update");
    expect(mockAuditLogs[0].entityId).toBe("scaleThresholds");
    expect(mockAuditLogs[0].afterJson).toEqual(validPayload);
  });

  it("3. updateScaleThresholds: 오류 주의 >= Sentry 검토 순서 위반 시 400 에러", async () => {
    const caller = systemConfigRouter.createCaller(presidentCtx);
    await expect(
      caller.updateScaleThresholds({
        errorsWarn: 4500,
        errorsSentry: 4000, // warn > sentry
        visitorsWarn: 8000,
        errorsMax: 5000,
        visitorsMax: 10000,
      })
    ).rejects.toThrow("오류 임계치는 주의 < Sentry 검토 < 상한 순서여야 합니다");
  });

  it("4. updateScaleThresholds: Sentry 검토 >= 게이지 상한 순서 위반 시 400 에러", async () => {
    const caller = systemConfigRouter.createCaller(presidentCtx);
    await expect(
      caller.updateScaleThresholds({
        errorsWarn: 3000,
        errorsSentry: 5500, // sentry > max
        visitorsWarn: 8000,
        errorsMax: 5000,
        visitorsMax: 10000,
      })
    ).rejects.toThrow("오류 임계치는 주의 < Sentry 검토 < 상한 순서여야 합니다");
  });

  it("5. updateScaleThresholds: 방문자 주의 >= 상한 순서 위반 시 400 에러", async () => {
    const caller = systemConfigRouter.createCaller(presidentCtx);
    await expect(
      caller.updateScaleThresholds({
        errorsWarn: 3000,
        errorsSentry: 4500,
        visitorsWarn: 12000, // warn > max
        errorsMax: 5000,
        visitorsMax: 10000,
      })
    ).rejects.toThrow("방문자 임계치는 주의 < 상한 순서여야 합니다");
  });

  it("6. updateScaleThresholds: 100 미만 또는 1,000,000 초과 시 유효성 검사 실패", async () => {
    const caller = systemConfigRouter.createCaller(presidentCtx);
    await expect(
      caller.updateScaleThresholds({
        errorsWarn: 50, // < 100
        errorsSentry: 4500,
        visitorsWarn: 8000,
        errorsMax: 5000,
        visitorsMax: 10000,
      })
    ).rejects.toThrow();
  });

  it("7. updateScaleThresholds: 매니저 권한으로 호출 시 FORBIDDEN 차단", async () => {
    const caller = systemConfigRouter.createCaller(managerCtx);
    await expect(
      caller.updateScaleThresholds({
        errorsWarn: 3000,
        errorsSentry: 4500,
        visitorsWarn: 8000,
        errorsMax: 5000,
        visitorsMax: 10000,
      })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  describe("isServerSecretKey and listPublicSystemConfigs", () => {
    it("비밀키 및 비-비밀키 판정 검증", () => {
      expect(isServerSecretKey("JWT_SIGNING_KEY")).toBe(true);
      expect(isServerSecretKey("UPSTASH_REDIS_REST_TOKEN")).toBe(true);
      expect(isServerSecretKey("oauth_credential")).toBe(true);
      expect(isServerSecretKey("llm.gemini")).toBe(true);

      expect(isServerSecretKey("site_title")).toBe(false);
      expect(isServerSecretKey("theme_color")).toBe(false);
      expect(isServerSecretKey("homepage_banner")).toBe(false);

      // 오탐 완화 및 우선순위 검증
      expect(isServerSecretKey("notification_token_label")).toBe(false);
      expect(isServerSecretKey("api_base_url")).toBe(true);
      expect(isServerSecretKey("sms_daily_limit")).toBe(false);
      expect(isServerSecretKey("sms_api_key")).toBe(true);
      expect(isServerSecretKey("JWT_SIGNING_KEY")).toBe(true);
      expect(isServerSecretKey("UPSTASH_REDIS_REST_TOKEN")).toBe(true);
      expect(isServerSecretKey("llm.gemini_label")).toBe(true);
      expect(isServerSecretKey("foo_label", 1)).toBe(true);
    });

    it("listPublicSystemConfigs: llm.gemini 제외 및 site_title 제외(허용목록 밖)", async () => {
      mockConfigStore.set("llm.gemini", { key: "llm.gemini", isSecret: 0, valueJson: "sk-live-123" });
      mockConfigStore.set("site_title", { key: "site_title", isSecret: 0, valueJson: "코웨이" });

      const configs = await listPublicSystemConfigs();
      const keys = configs.map((c) => c.key);
      expect(keys).not.toContain("llm.gemini");
      expect(keys).not.toContain("site_title");
    });

    it("listPublicSystemConfigs: 문서 id llm.gemini + key site_title 우회 차단", async () => {
      mockConfigStore.set("llm.gemini", { key: "site_title", isSecret: 0, valueJson: "sk-live-zzz" });
      mockConfigStore.set("site_title", { key: "site_title", isSecret: 0, valueJson: "코웨이" });

      const configs = await listPublicSystemConfigs();
      expect(JSON.stringify(configs)).not.toContain("sk-live");
      expect(configs.find((c) => c.valueJson === "sk-live-zzz")).toBeUndefined();
      const siteTitle = configs.find((c) => c.key === "site_title" && c.valueJson === "코웨이");
      expect(siteTitle).toBeUndefined();
    });

    it("새 우선순위(접미 예외 > 강한 비밀어 > 약한 비밀어) 및 변형/동적 단언 검증", () => {
      // (a) 판정 변형 갱신
      expect(isServerSecretKey("notification_token_label")).toBe(false);
      expect(isServerSecretKey("api_base_url")).toBe(true);

      // 토글 3종 false
      expect(isServerSecretKey("webhook_enabled")).toBe(false);
      expect(isServerSecretKey("smtp_enabled")).toBe(false);
      expect(isServerSecretKey("oauth_enabled")).toBe(false);

      // 신규 및 강한 단어 7종 true
      expect(isServerSecretKey("database_url")).toBe(true);
      expect(isServerSecretKey("mongodb_uri")).toBe(true);
      expect(isServerSecretKey("amqp_url")).toBe(true);
      expect(isServerSecretKey("github_pat")).toBe(true);
      expect(isServerSecretKey("encryption_key")).toBe(true);
      expect(isServerSecretKey("tls_cert")).toBe(true);
      expect(isServerSecretKey("private_pem")).toBe(true);

      // 유지 대상 true
      expect(isServerSecretKey("webhook_url")).toBe(true);
      expect(isServerSecretKey("slack_webhook_url")).toBe(true);
      expect(isServerSecretKey("dsn_url")).toBe(true);
      expect(isServerSecretKey("redis_url")).toBe(true);
      expect(isServerSecretKey("pg_connection_string")).toBe(true);
      expect(isServerSecretKey("JWT_SIGNING_KEY")).toBe(true);
      expect(isServerSecretKey("foo_label", 1)).toBe(true);
      expect(isServerSecretKey("llm.gemini_label")).toBe(true);

      // 유지 대상 false
      expect(isServerSecretKey("sms_daily_limit")).toBe(false);
      expect(isServerSecretKey("kakao_channel_name")).toBe(false);
      expect(isServerSecretKey("homepage_banner_title")).toBe(false);

      // 동적 단언
      expect(["a", "b", "c"].map((p) => p + "_webhook_url").every((k) => isServerSecretKey(k))).toBe(true);
      expect(["a", "b", "c"].map((p) => p + "_feature_enabled").every((k) => isServerSecretKey(k))).toBe(false);
      ["a", "b", "c"].forEach((p) => {
        expect(isServerSecretKey(p + "_webhook_url")).toBe(true);
        expect(isServerSecretKey(p + "_feature_enabled")).toBe(false);
      });
    });

    it("listPublicSystemConfigs: slack_webhook_url, api_base_url, site_title 전부 제외(허용목록 밖)", async () => {
      mockConfigStore.set("slack_webhook_url", {
        id: "slack_webhook_url",
        key: "slack_webhook_url",
        isSecret: 0,
        valueJson: "https://hooks.slack.com/services/T/B/xxx",
      });
      mockConfigStore.set("api_base_url", {
        id: "api_base_url",
        key: "api_base_url",
        isSecret: 0,
        valueJson: "https://api.coway.test",
      });
      mockConfigStore.set("site_title", {
        id: "site_title",
        key: "site_title",
        isSecret: 0,
        valueJson: "코웨이",
      });

      const configs = await listPublicSystemConfigs();
      const keys = configs.map((c) => c.key);
      expect(keys).not.toContain("slack_webhook_url");
      expect(keys).not.toContain("api_base_url");
      expect(keys).not.toContain("site_title");
      expect(JSON.stringify(configs)).not.toContain("https://hooks.slack.com");
      expect(configs.find((c) => c.key === "api_base_url")).toBeUndefined();
      expect(configs.find((c) => c.key === "site_title")).toBeUndefined();
    });

    it("listPublicSystemConfigs: 허용목록(contact, business_info) 포함 및 미허용/시크릿 제외 검증", async () => {
      // 1. 빈 저장소 -> []
      mockConfigStore.clear();
      expect(await listPublicSystemConfigs()).toEqual([]);

      // 2. contact (isSecret: 0) -> 포함, valueJson 그대로
      mockConfigStore.set("contact", {
        key: "contact",
        isSecret: 0,
        valueJson: { phone: "02-000" },
      });
      // 3. business_info (isSecret: 0) -> 포함, valueJson 그대로 ("X-Corp")
      mockConfigStore.set("business_info", {
        key: "business_info",
        isSecret: 0,
        valueJson: "X-Corp",
      });
      // 4. database_url (isSecret: 0) -> 제외 (허용목록 밖 및 서버 시크릿)
      mockConfigStore.set("database_url", {
        key: "database_url",
        isSecret: 0,
        valueJson: "postgres://u:p@h/db",
      });
      // 5. site_title (isSecret: 0) -> 제외 (허용목록 밖)
      mockConfigStore.set("site_title", {
        key: "site_title",
        isSecret: 0,
        valueJson: "코웨이",
      });

      const configs = await listPublicSystemConfigs();
      const keys = configs.map((c) => c.key);

      expect(keys).toContain("contact");
      expect(configs.find((c) => c.key === "contact")?.valueJson).toEqual({ phone: "02-000" });

      expect(keys).toContain("business_info");
      expect(configs.find((c) => c.key === "business_info")?.valueJson).toBe("X-Corp");

      expect(keys).not.toContain("database_url");
      expect(keys).not.toContain("site_title");
      expect(JSON.stringify(configs)).not.toContain("postgres://");

      // 6. { id: "contact", key: "site_title", isSecret: 0 } 불일치 제외
      mockConfigStore.clear();
      mockConfigStore.set("contact", {
        key: "site_title",
        isSecret: 0,
        valueJson: "mismatch",
      });
      const mismatchConfigs = await listPublicSystemConfigs();
      expect(mismatchConfigs).toEqual([]);

      // 7. { id: "contact", key: "contact", isSecret: 1 } 제외
      mockConfigStore.clear();
      mockConfigStore.set("contact", {
        key: "contact",
        isSecret: 1,
        valueJson: { phone: "02-000" },
      });
      const secretConfigs = await listPublicSystemConfigs();
      expect(secretConfigs).toEqual([]);
    });
  });
});
