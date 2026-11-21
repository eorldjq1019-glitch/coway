import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";

// JWKS1: Vercel 런타임은 require(esm) 이 안 된다. firebase-admin/auth 가 ESM 전용 패키지를 require 하면
// 관리자 비밀번호 로그인(passwordLoginRoute.ts createCustomToken)이 502 로 막힌다(11-18~11-21 운영 장애).
describe("JWKS1 firebase-admin/auth 는 require(esm) 없이 불러와져야 한다", () => {
  it("node --no-experimental-require-module 로 require('firebase-admin/auth') 가 exit 0", () => {
    const r = spawnSync(
      process.execPath,
      ["--no-experimental-require-module", "-e", "require('firebase-admin/auth')"],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    expect(r.stderr).not.toContain("ERR_REQUIRE_ESM");
    expect(r.status).toBe(0);
  });
});
