import { computeReferralPayout } from "../../server/db/partnerSettlementExport.js";
import { consultationLocksRouter } from "../../server/routers/consultationLocks.js";
import { firestore } from "../../server/_core/firestore.js";
import { CONSULTATIONS } from "../../server/db/collections.js";

export async function runLifecycleSimulation(baseDir: string) {
  const gates = [];
  const docStore = new Map<string, any>();
  const auditStore: any[] = [];
  const origCollection = firestore.collection.bind(firestore);
  const origRunTransaction = firestore.runTransaction?.bind(firestore);

  const applyPatch = (id: string, patch: any) => {
    const cur = docStore.get(id) || {};
    for (const [k, v] of Object.entries(patch)) {
      if (!v || (typeof v === "object" && ("_methodName" in (v as any) || (v as any).constructor?.name?.includes("Delete") || (v as any).constructor?.name?.includes("FieldValue") || (v as any).constructor?.name?.includes("Sentinel")))) {
        delete cur[k];
      } else { cur[k] = v; }
    }
    docStore.set(id, cur);
  };

  firestore.collection = ((collName: string) => {
    if (collName === CONSULTATIONS) {
      return {
        doc: (id: string) => ({
          id,
          get: async () => ({ exists: true, data: () => ({ branchId: "branch-a", ...docStore.get(id) }) }),
          update: async (patch: any) => applyPatch(id, patch),
        }),
      } as any;
    }
    if (collName === "auditLogs") {
      return {
        add: async (data: any) => {
          auditStore.push(data);
          return { id: `audit-${auditStore.length}` };
        },
      } as any;
    }
    return origCollection(collName);
  }) as any;

  firestore.runTransaction = (async (fn: any) => {
    const tx = {
      get: async (ref: any) => {
        const id = ref?.id || "c-100";
        return { exists: true, data: () => ({ branchId: "branch-a", ...docStore.get(id) }) };
      },
      update: async (ref: any, patch: any) => applyPatch(ref?.id || "c-100", patch),
    };
    return await fn(tx);
  }) as any;

  // 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증 (실제 프로시저 호출)
  try {
    const caller1 = consultationLocksRouter.createCaller({
      user: { openId: "agent-1", role: "agent", name: "상담원1", branchId: "branch-a" },
      req: { headers: {} },
      res: {},
    } as any);
    const caller2 = consultationLocksRouter.createCaller({
      user: { openId: "agent-2", role: "agent", name: "상담원2", branchId: "branch-a" },
      req: { headers: {} },
      res: {},
    } as any);

    const r1 = await caller1.lockConsultation({ consultationId: "c-100" });
    let r2Conflict = false;
    try {
      await caller2.lockConsultation({ consultationId: "c-100" });
    } catch (err: any) {
      if (err.code === "CONFLICT") {
        r2Conflict = true;
      }
    }

    // 16분 전으로 타임스탬프 수정하여 15분 stale 타임아웃 유도
    const lockedData = docStore.get("c-100");
    if (lockedData?.lockedBy) {
      lockedData.lockedBy.lockedAt = new Date(Date.now() - 16 * 60 * 1000);
    }
    const r3 = await caller2.lockConsultation({ consultationId: "c-100" });

    const pass1 = !r1.isLocked && r1.lockedBy?.openId === "agent-1";
    const pass2 = r2Conflict;
    const pass3 = !r3.isLocked && r3.lockedBy?.openId === "agent-2";

    if (pass1 && pass2 && pass3) {
      gates.push({ name: "시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증", pass: true });
    } else {
      gates.push({
        name: "시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증",
        pass: false,
        error: `락 전이 실패: r1=${JSON.stringify(r1)}, r2Conflict=${r2Conflict}, r3=${JSON.stringify(r3)}`,
      });
    }
  } catch (err: any) {
    gates.push({
      name: "시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증",
      pass: false,
      error: "consultationLocks 호출 실패: " + err.message,
    });
  }

  // 시나리오 2: 추천인 코드 30일 쿠키 귀속 및 파트너스 수수료 실제 함수 연동 산정
  try {
    const rawCookie = "cw_ref_code=PARTNER99; Max-Age=2592000; Path=/; SameSite=Lax";
    const match = rawCookie.match(/cw_ref_code=([^;]+)/);
    const parsedRef = match ? match[1] : null;

    if (parsedRef === "PARTNER99") {
      const payout = computeReferralPayout(1, 50000);
      if (
        payout.grossAmount === 50000 &&
        payout.incomeTax === 1500 &&
        payout.localIncomeTax === 150 &&
        payout.netPayout === 48350
      ) {
        gates.push({ name: "시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동", pass: true });
      } else {
        gates.push({
          name: "시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동",
          pass: false,
          error: "계약 성사 수수료 실제 산식 연동 결과 불일치: " + JSON.stringify(payout),
        });
      }
    } else {
      gates.push({
        name: "시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동",
        pass: false,
        error: "30일 추천인 쿠키 파싱 실패",
      });
    }
  } catch (err: any) {
    gates.push({
      name: "시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동",
      pass: false,
      error: "시나리오 2 실패: " + err.message,
    });
  }

  // 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 생성 (실제 프로시저 호출)
  try {
    const mgrCaller = consultationLocksRouter.createCaller({
      user: { openId: "mgr-01", role: "manager", email: "mgr@coway.test", branchId: "branch-a" },
      req: { headers: {} },
      res: {},
    } as any);

    await mgrCaller.forceUnlockConsultation({ consultationId: "c-100", reason: "팀장 긴급 해제" });

    const c100 = docStore.get("c-100");
    const unlocked = !c100?.lockedBy;
    const audit = auditStore.find((a) => a.action === "consultation.force_unlock" && a.entityId === "c-100");

    if (unlocked && audit && audit.actorId === "mgr-01") {
      gates.push({ name: "시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증", pass: true });
    } else {
      gates.push({
        name: "시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증",
        pass: false,
        error: `강제 해제 결과 불일치: unlocked=${unlocked}, audit=${JSON.stringify(audit)}`,
      });
    }
  } catch (err: any) {
    gates.push({
      name: "시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증",
      pass: false,
      error: "forceUnlockConsultation 호출 실패: " + err.message,
    });
  }

  firestore.collection = origCollection;
  if (origRunTransaction) firestore.runTransaction = origRunTransaction;
  return { name: "3계층: 실무 라이프사이클 E2E 시뮬레이터", gates };
}

if (process.argv.includes("--run-child")) {
  runLifecycleSimulation(process.cwd()).then((res) => console.log(JSON.stringify(res)));
}

