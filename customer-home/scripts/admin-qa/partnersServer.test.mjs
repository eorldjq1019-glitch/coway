import { describe, it, expect } from "vitest";
import { buildPartnersEnv } from "./partnersServer.mjs";

describe("partnersServer buildPartnersEnv", () => {
  it("emulatorHost 있으면 FIRESTORE_EMULATOR_HOST 설정·자격증명 빈 값", () => {
    const baseEnv = {
      NODE_ENV: "production",
      PORT: "9999",
      FIREBASE_SERVICE_ACCOUNT_JSON: "{\"type\":\"service_account\"}",
      GOOGLE_APPLICATION_CREDENTIALS: "/path/to/creds.json",
      CUSTOM_VAR: "custom_value",
    };

    const env = buildPartnersEnv(baseEnv, {
      emulatorHost: "127.0.0.1:8080",
      port: 3021,
    });

    expect(env.NODE_ENV).toBe("development");
    expect(env.PORT).toBe("3021");
    expect(env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
    expect(env.FIREBASE_PROJECT_ID).toBe("coway-2026");
    expect(env.GCLOUD_PROJECT).toBe("coway-2026");
    expect(env.FIREBASE_SERVICE_ACCOUNT_JSON).toBe("");
    expect(env.GOOGLE_APPLICATION_CREDENTIALS).toBe("");
    expect(env.CUSTOM_VAR).toBe("custom_value");
  });

  it("emulatorHost 없으면 throw (빈 문자열, undefined 등)", () => {
    expect(() => buildPartnersEnv({}, { emulatorHost: "", port: 3021 })).toThrow(
      "에뮬레이터 없이 파트너스 서버 금지"
    );
    expect(() => buildPartnersEnv({}, { emulatorHost: "   ", port: 3021 })).toThrow(
      "에뮬레이터 없이 파트너스 서버 금지"
    );
    expect(() => buildPartnersEnv({}, { emulatorHost: null, port: 3021 })).toThrow(
      "에뮬레이터 없이 파트너스 서버 금지"
    );
    expect(() => buildPartnersEnv({}, { port: 3021 })).toThrow(
      "에뮬레이터 없이 파트너스 서버 금지"
    );
  });
});
