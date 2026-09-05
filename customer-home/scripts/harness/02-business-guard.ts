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
  managerProcedure,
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

  // 2. 4-Tier Stealth RBAC 권한 매트릭스 (실제 tRPC 미들웨어 호출)
  try {
    const rbacRouter = router({
      agentProc: agentProcedure.query(() => "agent_ok"),
      managerProc: managerProcedure.query(() => "manager_ok"),
      presidentProc: presidentProcedure.query(() => "president_ok"),
      devProc: developerProcedure.query(() => "dev_ok"),
    });

    const ctxFor = (role: string) => ({
      req: { headers: {} },
      res: {},
      user: { openId: `user-${role}`, role, branchId: "gangnam" },
    } as any);

    const agentCaller = rbacRouter.createCaller(ctxFor("agent"));
    const managerCaller = rbacRouter.createCaller(ctxFor("manager"));
    const presidentCaller = rbacRouter.createCaller(ctxFor("president"));
    const devCaller = rbacRouter.createCaller(ctxFor("developer"));

    const rbacFailures: string[] = [];
    const expectAllowed = async (fn: () => Promise<any>, label: string) => {
      try { await fn(); } catch (err: any) { rbacFailures.push(`${label} 허용 실패: ${err.message}`); }
    };
    const expectForbidden = async (fn: () => Promise<any>, label: string) => {
      try {
        await fn();
        rbacFailures.push(`${label} 차단 실패 (예외 없이 통과됨)`);
      } catch (err: any) {
        if (err?.code !== "FORBIDDEN") rbacFailures.push(`${label} 에러 코드 불일치: ${err?.code}`);
      }
    };

    // Agent 매트릭스 (본인만 허용, 상위 거부)
    await expectAllowed(() => agentCaller.agentProc(), "agent -> agentProc");
    await expectForbidden(() => agentCaller.managerProc(), "agent -> managerProc");
    await expectForbidden(() => agentCaller.presidentProc(), "agent -> presidentProc");
    await expectForbidden(() => agentCaller.devProc(), "agent -> devProc");

    // Manager 매트릭스
    await expectAllowed(() => managerCaller.agentProc(), "manager -> agentProc");
    await expectAllowed(() => managerCaller.managerProc(), "manager -> managerProc");
    await expectForbidden(() => managerCaller.presidentProc(), "manager -> presidentProc");
    await expectForbidden(() => managerCaller.devProc(), "manager -> devProc");

    // President 매트릭스
    await expectAllowed(() => presidentCaller.agentProc(), "president -> agentProc");
    await expectAllowed(() => presidentCaller.managerProc(), "president -> managerProc");
    await expectAllowed(() => presidentCaller.presidentProc(), "president -> presidentProc");
    await expectForbidden(() => presidentCaller.devProc(), "president -> devProc");

    // Developer 매트릭스 (전체 허용)
    await expectAllowed(() => devCaller.agentProc(), "dev -> agentProc");
    await expectAllowed(() => devCaller.managerProc(), "dev -> managerProc");
    await expectAllowed(() => devCaller.presidentProc(), "dev -> presidentProc");
    await expectAllowed(() => devCaller.devProc(), "dev -> devProc");

    if (rbacFailures.length === 0) {
      gates.push({ name: "4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)", pass: true });
    } else {
      gates.push({
        name: "4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)",
        pass: false,
        error: rbacFailures.join("; "),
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
    const pendingUserCtx = { req: { headers: {} }, res: {}, user: { role: "pending" } } as any;

    const caller = probe.createCaller(noAuthCtx);
    const pendingCaller = probe.createCaller(pendingUserCtx);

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
        if (err?.code !== "UNAUTHORIZED" && err?.code !== "FORBIDDEN") {
          failures.push(`${label} 에러 코드 불일치: ${err?.code}`);
        }
      }
    };
    await checkUnauthorized(() => caller.needsUser(), "#2 needsUser()");
    await checkUnauthorized(() => caller.agentOnly(), "#3 agentOnly()");
    await checkUnauthorized(() => caller.presidentOnly(), "#4 presidentOnly()");
    await checkUnauthorized(() => pendingCaller.agentOnly(), "#5 agentOnly(pending 승인대기 차단)");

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

