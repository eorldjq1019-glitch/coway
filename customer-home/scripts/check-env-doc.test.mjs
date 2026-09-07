import { test, expect } from "vitest";
import {
  extractEnvKeysFromContent,
  parseDocEnvKeys,
  isAllowed,
} from "./check-env-doc.mjs";

test("check-env-doc: process.env 점 표기 추출", () => {
  const sample = `
    const jwt = process.env.JWT_SECRET;
    const optional = process.env?.CANONICAL_ORIGIN;
    const backup = process.env.FIREBASE_CLIENT_EMAIL || "";
  `;
  const keys = extractEnvKeysFromContent(sample);
  expect(keys).toContain("JWT_SECRET");
  expect(keys).toContain("CANONICAL_ORIGIN");
  expect(keys).toContain("FIREBASE_CLIENT_EMAIL");
});

test("check-env-doc: process.env 대괄호 문자열 추출", () => {
  const sample = `
    const redis = process.env['UPSTASH_REDIS_REST_URL'];
    const token = process.env["UPSTASH_REDIS_REST_TOKEN"];
    const secret = process.env?.['PARTNER_PORTAL_SECRET'];
  `;
  const keys = extractEnvKeysFromContent(sample);
  expect(keys).toContain("UPSTASH_REDIS_REST_URL");
  expect(keys).toContain("UPSTASH_REDIS_REST_TOKEN");
  expect(keys).toContain("PARTNER_PORTAL_SECRET");
});

test("check-env-doc: import.meta.env 추출", () => {
  const sample = `
    const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
    const anon = import.meta.env["VITE_SUPABASE_ANON_KEY"];
    const r2 = import.meta.env?.VITE_R2_PUBLIC_URL;
  `;
  const keys = extractEnvKeysFromContent(sample);
  expect(keys).toContain("VITE_FIREBASE_API_KEY");
  expect(keys).toContain("VITE_SUPABASE_ANON_KEY");
  expect(keys).toContain("VITE_R2_PUBLIC_URL");
});

test("check-env-doc: 허용 목록(NODE_ENV, VERCEL*, CI, VITEST, DEV, MODE) 제외", () => {
  const sample = `
    const isProd = process.env.NODE_ENV === "production";
    const vercel = process.env.VERCEL_URL;
    const vercelEnv = process.env.VERCEL_ENV;
    const ci = process.env.CI;
    const isTest = process.env.VITEST;
    const dev = import.meta.env.DEV;
    const mode = import.meta.env.MODE;
    const validKey = process.env.SENSITIVE_ENVELOPE_KEY;
  `;
  const keys = extractEnvKeysFromContent(sample);
  expect(keys).toEqual(["SENSITIVE_ENVELOPE_KEY"]);
  expect(isAllowed("NODE_ENV")).toBe(true);
  expect(isAllowed("VERCEL_GIT_COMMIT_SHA")).toBe(true);
  expect(isAllowed("CI")).toBe(true);
  expect(isAllowed("DEV")).toBe(true);
  expect(isAllowed("MODE")).toBe(true);
  expect(isAllowed("JWT_SECRET")).toBe(false);
});

test("check-env-doc: 문서 마크다운 표 키 파싱", () => {
  const sampleDoc = `
# 환경변수 분류표
| 변수명 | 앱 | 분류 | 용도 | 없을 때 동작 | 근거 file:line |
| --- | --- | --- | --- | --- | --- |
| \`JWT_SECRET\` | customer | 필수 | 세션 및 JWT 암호화 키 | 기동 실패 | server/_core/env.ts:5 |
| UPSTASH_REDIS_REST_URL | 공통 | 필수 | Redis REST URL | 기동 실패 | server/_core/env.ts:35 |
  `;
  const keys = parseDocEnvKeys(sampleDoc);
  expect(keys.has("JWT_SECRET")).toBe(true);
  expect(keys.has("UPSTASH_REDIS_REST_URL")).toBe(true);
  expect(keys.has("변수명")).toBe(false);
});
