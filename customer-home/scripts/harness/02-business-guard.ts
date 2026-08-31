import fs from "fs";
import path from "path";
import { computeReferralPayout } from "../../server/db/partnerSettlementExport.ts";
import { maskPhoneNumber } from "../../server/db/crmActivities.ts";
import {
  router,
  publicProcedure,
  protectedProcedure,
  agentProcedure,
  presidentProcedure,
  developerProcedure,
} from "../../server/_core/trpc.ts";

export async function runBusinessGuard(baseDir: string) {
  const gates = [];

  // 1. 파트너스 3.3% 원천징수 산식 (실제 computeReferralPayout 함수 호출)
  try {
    const res = computeReferralPayout(7, 50000);
    if (
      res.grossAmount === 350000 &&
      res.incomeTax === 10500 &&
      res.localIncomeTax === 1050 &&
      res.netPayout === 338450
    ) {
      gates.push({ name: "파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)", pass: true });
    } else {
      gates.push({
        name: "파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)",
        pass: false,
        error: "산식 결과 불일치: " + JSON.stringify(res),
      });
    }
  } catch (err: any) {
    gates.push({
      name: "파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)",
      pass: false,
      error: "함수 호출 실패: " + err.message,
    });
  }

  // 2. 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts 소스 정밀 검사)
  try {
    const trpcPath = path.join(baseDir, "server", "_core", "trpc.ts");
    const trpcContent = fs.readFileSync(trpcPath, "utf8");

    const hasAgent = trpcContent.includes('export const agentProcedure') && trpcContent.includes('role === "agent"');
    const hasManager = trpcContent.includes('export const managerProcedure') && trpcContent.includes('role === "manager"');
    const hasPresident = trpcContent.includes('export const presidentProcedure') && trpcContent.includes('role === "president"');
    const hasDeveloper = trpcContent.includes('export const developerProcedure') && trpcContent.includes('role === "developer"');

    const devBlockMatch = trpcContent.match(/export const developerProcedure[\s\S]*?\n\);/);
    const devBlock = devBlockMatch ? devBlockMatch[0] : "";
    const devLeaksLowerRole = devBlock.includes('"agent"') || devBlock.includes('"manager"');

    if (hasAgent && hasManager && hasPresident && hasDeveloper && !devLeaksLowerRole) {
      gates.push({ name: "4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)", pass: true });
    } else {
      gates.push({
        name: "4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)",
        pass: false,
        error: "RBAC 정의 오류 또는 developerProcedure 권한 누출 발견",
      });
    }
  } catch (err: any) {
    gates.push({
      name: "4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)",
      pass: false,
      error: "trpc.ts 검사 실패: " + err.message,
    });
  }

  // 3. 무인증 요청 차단 (런타임 tRPC 호출)
  try {
    const probe = router({
      open: publicProcedure.query(() => "ok"),
      needsUser: protectedProcedure.query(() => "ok"),
      agentOnly: agentProcedure.query(() => "ok"),
      presidentOnly: presidentProcedure.query(() => "ok"),
      devOnly: developerProcedure.query(() => "ok"),
    });

    const noAuthCtx = { req: { headers: {} }, res: {}, user: null } as any;
    const injectedUserCtx = { req: { headers: {} }, res: {}, user: { role: "president" } } as any;

    const caller = probe.createCaller(noAuthCtx);
    const injectedCaller = probe.createCaller(injectedUserCtx);

    const failures: string[] = [];

    // #1 open(): 토큰 없음, user: null -> 성공해야 함
    try {
      const res = await caller.open();
      if (res !== "ok") {
        failures.push(`#1 open() 결과 불일치 (기대: "ok", 실제: ${JSON.stringify(res)})`);
      }
    } catch (err: any) {
      failures.push(`#1 open() 무인증 호출 실패: ${err?.message || err}`);
    }

    // #2 needsUser(): 토큰 없음, user: null -> UNAUTHORIZED 거부
    try {
      await caller.needsUser();
      failures.push(`#2 needsUser() 무인증 호출이 예외 없이 성공함`);
    } catch (err: any) {
      if (err?.code !== "UNAUTHORIZED") {
        failures.push(`#2 needsUser() 에러 코드 불일치 (기대: UNAUTHORIZED, 실제: ${err?.code})`);
      }
    }

    // #3 agentOnly(): 토큰 없음, user: null -> UNAUTHORIZED 거부
    try {
      await caller.agentOnly();
      failures.push(`#3 agentOnly() 무인증 호출이 예외 없이 성공함`);
    } catch (err: any) {
      if (err?.code !== "UNAUTHORIZED") {
        failures.push(`#3 agentOnly() 에러 코드 불일치 (기대: UNAUTHORIZED, 실제: ${err?.code})`);
      }
    }

    // #4 presidentOnly(): 토큰 없음, user: null -> UNAUTHORIZED 거부
    try {
      await caller.presidentOnly();
      failures.push(`#4 presidentOnly() 무인증 호출이 예외 없이 성공함`);
    } catch (err: any) {
      if (err?.code !== "UNAUTHORIZED") {
        failures.push(`#4 presidentOnly() 에러 코드 불일치 (기대: UNAUTHORIZED, 실제: ${err?.code})`);
      }
    }

    // #5 agentOnly(): 토큰 없음, user: { role: "president" } 주입 -> UNAUTHORIZED 거부
    try {
      await injectedCaller.agentOnly();
      failures.push(`#5 agentOnly(유저 주입) 토큰 없는 호출이 예외 없이 성공함`);
    } catch (err: any) {
      if (err?.code !== "UNAUTHORIZED") {
        failures.push(`#5 agentOnly(유저 주입) 에러 코드 불일치 (기대: UNAUTHORIZED, 실제: ${err?.code})`);
      }
    }

    if (failures.length === 0) {
      gates.push({ name: "무인증 요청 차단 (런타임 tRPC 호출)", pass: true });
    } else {
      gates.push({
        name: "무인증 요청 차단 (런타임 tRPC 호출)",
        pass: false,
        error: failures.join("; "),
      });
    }
  } catch (err: any) {
    gates.push({
      name: "무인증 요청 차단 (런타임 tRPC 호출)",
      pass: false,
      error: "런타임 프로브 검사 실행 실패: " + err.message,
    });
  }

  // 4. PIPA 전화번호 마스킹 (실제 maskPhoneNumber 함수 호출)
  try {
    const m1 = maskPhoneNumber("01012345678");
    const m2 = maskPhoneNumber("010-1234-5678");
    if (m1 === "010-****-5678" && m2 === "010-****-5678") {
      gates.push({ name: "PIPA 전화번호 마스킹 (maskPhoneNumber)", pass: true });
    } else {
      gates.push({
        name: "PIPA 전화번호 마스킹 (maskPhoneNumber)",
        pass: false,
        error: "마스킹 결과 불일치: m1=" + m1 + ", m2=" + m2,
      });
    }
  } catch (err: any) {
    gates.push({
      name: "PIPA 전화번호 마스킹 (maskPhoneNumber)",
      pass: false,
      error: "maskPhoneNumber 호출 실패: " + err.message,
    });
  }

  return { name: "2계층: 비즈니스 산식 & 보안 가드", gates };
}

if (process.argv.includes("--run-child")) {
  runBusinessGuard(process.cwd()).then((res) => console.log(JSON.stringify(res)));
}

