import fs from "fs";
import path from "path";
import { computeReferralPayout } from "../../server/db/partnerSettlementExport.ts";
import { maskPhoneNumber } from "../../server/db/crmActivities.ts";
import { computeRentalQuote } from "../../shared/rentalQuote.ts";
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
    const pass = res.grossAmount === 350000 && res.incomeTax === 10500 && res.localIncomeTax === 1050 && res.netPayout === 338450;
    gates.push({ name: "파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)", pass, error: pass ? undefined : "산식 불일치" });
  } catch (err: any) {
    gates.push({ name: "파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)", pass: false, error: err.message });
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

    const checkUnauthorized = async (fn: () => Promise<any>, label: string) => {
      try {
        await fn();
        failures.push(`${label} 무인증 호출이 예외 없이 성공함`);
      } catch (err: any) {
        if (err?.code !== "UNAUTHORIZED") {
          failures.push(`${label} 에러 코드 불일치: ${err?.code}`);
        }
      }
    };
    await checkUnauthorized(() => caller.needsUser(), "#2 needsUser()");
    await checkUnauthorized(() => caller.agentOnly(), "#3 agentOnly()");
    await checkUnauthorized(() => caller.presidentOnly(), "#4 presidentOnly()");
    await checkUnauthorized(() => injectedCaller.agentOnly(), "#5 agentOnly(유저 주입)");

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
    const pass = maskPhoneNumber("01012345678") === "010-****-5678" && maskPhoneNumber("010-1234-5678") === "010-****-5678";
    gates.push({ name: "PIPA 전화번호 마스킹 (maskPhoneNumber)", pass, error: pass ? undefined : "마스킹 불일치" });
  } catch (err: any) {
    gates.push({ name: "PIPA 전화번호 마스킹 (maskPhoneNumber)", pass: false, error: err.message });
  }

  // 5. 렌탈 견적 산식 (computeRentalQuote)
  try {
    const table = {
      terms: [36, 60, 72, 84],
      careTypes: [{ type: "self", cycleMonths: 6, label: "셀프" }],
      cells: { "general:84:self": { monthlyFee: 14450 } },
      autoDebitIncluded: true,
      version: 1,
    };
    const q1 = computeRentalQuote({ priceTable: table as any, term: 84, careType: "self", cardIssuer: "신한", cardTier: 300000 });
    const q2 = computeRentalQuote({ priceTable: table as any, term: 84, careType: "self", cardIssuer: "신한", cardTier: 1500000 });
    const q3 = computeRentalQuote({ priceTable: table as any, channel: "special", term: 84, careType: "self" });
    const pass = q1?.monthlyAfterCard === 1450 && q2?.monthlyAfterCard === 0 && q3?.channelUsed === "general" && q3?.monthlyFee === 14450;

    gates.push({ name: "렌탈 견적 산식 (computeRentalQuote)", pass, error: pass ? undefined : "산식 결과 불일치" });
  } catch (err: any) {
    gates.push({ name: "렌탈 견적 산식 (computeRentalQuote)", pass: false, error: err.message });
  }

  return { name: "2계층: 비즈니스 산식 & 보안 가드", gates };
}

if (process.argv.includes("--run-child")) {
  runBusinessGuard(process.cwd()).then((res) => console.log(JSON.stringify(res)));
}

