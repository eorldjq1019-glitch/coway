import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import http from "http";
import fs from "node:fs";
import path from "node:path";
import type { AddressInfo } from "net";
import {
  GOOGLE_VERIFICATION_FILE_REGEX,
  NAVER_VERIFICATION_FILE_REGEX,
  SITE_VERIFICATION_KEY,
  extractVerificationFileName,
} from "../shared/homeBenefits.js";
import { registerSiteVerificationRoutes } from "./_core/siteVerificationRoutes.js";
import { registerStoreSeoRoutes } from "./_core/storeSeoRoutes.js";
import { systemConfigsRouter } from "./routers/systemConfigs.js";
import * as dbMod from "./db.js";

describe("HB1B — 검색엔진 소유 확인 HTML 파일 방식 검증", () => {
  let app: express.Express;
  let server: http.Server;
  let baseUrl: string;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // 1. 정규식(정상·대문자·확장자 다름·경로 섞임 거부)
  it("정규식: 정상 일치 및 대문자·확장자 다름·경로 섞임 거부", () => {
    // Google 정상
    expect(GOOGLE_VERIFICATION_FILE_REGEX.test("google1234abcd.html")).toBe(true);
    expect(GOOGLE_VERIFICATION_FILE_REGEX.test("google0123456789abcdef0123456789abcdef.html")).toBe(true);

    // Google 거부 케이스
    expect(GOOGLE_VERIFICATION_FILE_REGEX.test("google1234ABCD.html")).toBe(false); // 대문자
    expect(GOOGLE_VERIFICATION_FILE_REGEX.test("GOOGLE1234abcd.html")).toBe(false); // 대문자
    expect(GOOGLE_VERIFICATION_FILE_REGEX.test("google1234abcd.htm")).toBe(false); // 확장자 다름
    expect(GOOGLE_VERIFICATION_FILE_REGEX.test("google1234abcd.txt")).toBe(false); // 확장자 다름
    expect(GOOGLE_VERIFICATION_FILE_REGEX.test("/google1234abcd.html")).toBe(false); // 경로 슬래시
    expect(GOOGLE_VERIFICATION_FILE_REGEX.test("path/google1234abcd.html")).toBe(false); // 상대 경로
    expect(GOOGLE_VERIFICATION_FILE_REGEX.test("google1234567.html")).toBe(false); // 8자 미만
    expect(GOOGLE_VERIFICATION_FILE_REGEX.test(`google${"a".repeat(65)}.html`)).toBe(false); // 64자 초과

    // Naver 정상
    expect(NAVER_VERIFICATION_FILE_REGEX.test("naver1234abcd.html")).toBe(true);
    expect(NAVER_VERIFICATION_FILE_REGEX.test("naver0123456789abcdef0123456789abcdef.html")).toBe(true);

    // Naver 거부 케이스
    expect(NAVER_VERIFICATION_FILE_REGEX.test("naver1234ABCD.html")).toBe(false); // 대문자
    expect(NAVER_VERIFICATION_FILE_REGEX.test("NAVER1234abcd.html")).toBe(false); // 대문자
    expect(NAVER_VERIFICATION_FILE_REGEX.test("naver1234abcd.htm")).toBe(false); // 확장자 다름
    expect(NAVER_VERIFICATION_FILE_REGEX.test("naver1234abcd.txt")).toBe(false); // 확장자 다름
    expect(NAVER_VERIFICATION_FILE_REGEX.test("/naver1234abcd.html")).toBe(false); // 경로 슬래시
    expect(NAVER_VERIFICATION_FILE_REGEX.test("path/naver1234abcd.html")).toBe(false); // 상대 경로
    expect(NAVER_VERIFICATION_FILE_REGEX.test("naver1234567.html")).toBe(false); // 8자 미만
    expect(NAVER_VERIFICATION_FILE_REGEX.test(`naver${"a".repeat(65)}.html`)).toBe(false); // 64자 초과
  });

  // 2. extractVerificationFileName
  it("extractVerificationFileName: URL 및 경로에서 파일 이름만 추출", () => {
    expect(extractVerificationFileName("https://coway.cowaygoodlife.kr/google1234abcd.html")).toBe("google1234abcd.html");
    expect(extractVerificationFileName("/var/www/naver1234abcd.html")).toBe("naver1234abcd.html");
    expect(extractVerificationFileName("C:\\Downloads\\google1234abcd.html")).toBe("google1234abcd.html");
    expect(extractVerificationFileName("google1234abcd.html")).toBe("google1234abcd.html");
    expect(extractVerificationFileName("naver1234abcd.html?test=1#hash")).toBe("naver1234abcd.html");
    expect(extractVerificationFileName("  google1234abcd.html  ")).toBe("google1234abcd.html");
    expect(extractVerificationFileName("")).toBe("");
  });

  // 3. 저장값과 같은 파일 요청 → 200·정확한 본문
  it("저장값과 같은 파일 요청: 200 응답 및 정확한 본문/헤더 반환", async () => {
    vi.spyOn(dbMod, "listPublicSystemConfigs").mockResolvedValue([
      {
        key: SITE_VERIFICATION_KEY,
        valueJson: {
          google: "google1234abcd5678.html",
          naver: "naver1234abcd5678.html",
        },
      },
    ]);

    app = express();
    registerSiteVerificationRoutes(app);
    server = app.listen(0);
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;

    // Google 확인
    const resGoogle = await fetch(`${baseUrl}/google1234abcd5678.html`);
    expect(resGoogle.status).toBe(200);
    expect(resGoogle.headers.get("content-type")).toContain("text/html; charset=utf-8");
    const textGoogle = await resGoogle.text();
    expect(textGoogle).toBe("google-site-verification: google1234abcd5678.html");

    // Naver 확인
    const resNaver = await fetch(`${baseUrl}/naver1234abcd5678.html`);
    expect(resNaver.status).toBe(200);
    expect(resNaver.headers.get("content-type")).toContain("text/html; charset=utf-8");
    const textNaver = await resNaver.text();
    expect(textNaver).toBe("naver-site-verification: naver1234abcd5678.html");
  });

  // 4. 다른 이름 → 404
  it("저장값과 다른 파일 요청: 404 반환", async () => {
    vi.spyOn(dbMod, "listPublicSystemConfigs").mockResolvedValue([
      {
        key: SITE_VERIFICATION_KEY,
        valueJson: {
          google: "google1234abcd5678.html",
          naver: "naver1234abcd5678.html",
        },
      },
    ]);

    app = express();
    registerSiteVerificationRoutes(app);
    server = app.listen(0);
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;

    const resGoogleMismatch = await fetch(`${baseUrl}/google9999ffff0000.html`);
    expect(resGoogleMismatch.status).toBe(404);

    const resNaverMismatch = await fetch(`${baseUrl}/naver9999ffff0000.html`);
    expect(resNaverMismatch.status).toBe(404);
  });

  // 5. 설정 없음·조회 실패 → 404
  it("설정 없음 또는 DB 조회 실패 시 404 반환", async () => {
    app = express();
    registerSiteVerificationRoutes(app);
    server = app.listen(0);
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;

    // 5-1. 설정 없음 (빈 배열)
    vi.spyOn(dbMod, "listPublicSystemConfigs").mockResolvedValue([]);
    const resNoConfig = await fetch(`${baseUrl}/google1234abcd5678.html`);
    expect(resNoConfig.status).toBe(404);

    // 5-2. site_verification 값이 빈 객체
    vi.spyOn(dbMod, "listPublicSystemConfigs").mockResolvedValue([
      { key: SITE_VERIFICATION_KEY, valueJson: {} },
    ]);
    const resEmptyConfig = await fetch(`${baseUrl}/google1234abcd5678.html`);
    expect(resEmptyConfig.status).toBe(404);

    // 5-3. 조회 실패 (예외 던짐)
    vi.spyOn(dbMod, "listPublicSystemConfigs").mockRejectedValue(new Error("DB failure"));
    const resDbError = await fetch(`${baseUrl}/google1234abcd5678.html`);
    expect(resDbError.status).toBe(404);
  });

  // 6. save 에 google<script>.html → BAD_REQUEST·firestore 쓰기 0
  it("save: google<script>.html 시 BAD_REQUEST 및 firestore set 호출 0건", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    const caller = systemConfigsRouter.createCaller({
      user: { role: "super_admin", openId: "dev-1", email: "dev@coway.kr" } as any,
    } as any);

    await expect(
      caller.save({
        key: SITE_VERIFICATION_KEY,
        valueJson: { google: "google<script>.html" },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  it("save: 대표 계정으로 SITE_VERIFICATION_KEY 수정 시 FORBIDDEN 및 firestore set 호출 0건", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    const presCaller = systemConfigsRouter.createCaller({
      user: { role: "president", openId: "pres-1", email: "pres@coway.kr" } as any,
    } as any);

    await expect(
      presCaller.save({
        key: SITE_VERIFICATION_KEY,
        valueJson: { google: "google1234abcd5678.html" },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  // 7. vercel.json rewrites 에서 두 규칙이 마지막 "/(.*)" 보다 앞에 있음
  it("vercel.json: 구글/네이버 확인 파일 rewrite 규칙이 catch-all (/(.*)) 보다 앞에 등록됨", () => {
    const vercelJsonPath = path.resolve(process.cwd(), "vercel.json");
    const raw = fs.readFileSync(vercelJsonPath, "utf8");
    const parsed = JSON.parse(raw);
    const rewrites: { source: string; destination: string }[] = parsed.rewrites || [];

    const googleIdx = rewrites.findIndex((r) => r.source === "/(google[0-9a-f]+\\.html)");
    const naverIdx = rewrites.findIndex((r) => r.source === "/(naver[0-9a-f]+\\.html)");
    const catchAllIdx = rewrites.findIndex((r) => r.source === "/(.*)");

    expect(googleIdx).toBeGreaterThanOrEqual(0);
    expect(naverIdx).toBeGreaterThanOrEqual(0);
    expect(catchAllIdx).toBeGreaterThanOrEqual(0);

    expect(googleIdx).toBeLessThan(catchAllIdx);
    expect(naverIdx).toBeLessThan(catchAllIdx);

    expect(rewrites[googleIdx].destination).toBe("/api/index.ts");
    expect(rewrites[naverIdx].destination).toBe("/api/index.ts");
  });

  // 8. storeSeoRoutes 의 routes 에 "/" 없음
  it("storeSeoRoutes: routes 배열에 '/' 경로가 등록되어 있지 않음", () => {
    const seoApp = express();
    registerStoreSeoRoutes(seoApp);

    const routes: string[] = [];
    // express router stack에서 get 라우트 추출
    if ((seoApp as any)._router && (seoApp as any)._router.stack) {
      for (const layer of (seoApp as any)._router.stack) {
        if (layer.route && layer.route.path) {
          routes.push(layer.route.path);
        }
      }
    }

    expect(routes).not.toContain("/");
    expect(routes).toContain("/c/:slug");
    expect(routes).toContain("/product/:id");
    expect(routes).toContain("/benefits");
    expect(routes).toContain("/benefits/:tab");
    expect(routes).toContain("/reviews");
    expect(routes).toContain("/sitemap-store.xml");
  });
});
