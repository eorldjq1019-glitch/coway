import { initTRPC, TRPCError } from "@trpc/server";
import type { TrpcContext } from "./context.js";
import { listFeatureFlagsWithState } from "../db/featureFlags.js";

const t = initTRPC.context<TrpcContext>().create();

/**
 * 플래그 조회 실패(Firestore 장애/타임아웃 등) 시 즉시 차단해야 하는 보안/금융 민감 플래그 (Fail-Closed).
 * - excel_data_export: 대용량 고객 개인정보(PII) 유출 위험을 원천 차단하기 위함
 * 
 * 위 목록 외의 일반 비즈니스 플래그는 조회 장애 시에도 기존 서비스가 중단되지 않도록 통과(Fail-Open) 처리한다.
 */
export const FAIL_CLOSED_FLAGS = [
  "excel_data_export",
  "partner_doc_upload",
  "rrn_collection",
  "sms_send",
] as const;

export type FailClosedFlagKey = (typeof FAIL_CLOSED_FLAGS)[number];

export function isFailClosedFlag(key: string): boolean {
  return (FAIL_CLOSED_FLAGS as readonly string[]).includes(key);
}

/**
 * tRPC 미들웨어 팩토리: 특정 기능 플래그 및 긴급 킬스위치 상태를 강제 검증.
 * 1. emergency_killswitch 가 활성화(ON)되어 있으면 모든 가드 프로시저 FORBIDDEN 차단
 * 2. 대상 flagKey 가 비활성화(OFF)되어 있으면 FORBIDDEN 차단
 * 3. 플래그 조회 실패 시: FAIL_CLOSED_FLAGS에 속하면 FORBIDDEN 차단, 그 외는 통과(Fail-Open)
 */
export const flagGuard = (flagKey: string) =>
  t.middleware(async ({ next }) => {
    let result;
    try {
      result = await listFeatureFlagsWithState();
    } catch (err) {
      if (isFailClosedFlag(flagKey)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            "시스템 플래그 조회 실패로 보안상 실행이 차단되었습니다. (Fail-Closed)",
          cause: err,
        });
      }
      return next();
    }

    const { flags, state } = result;
    if (state === "failed") {
      if (isFailClosedFlag(flagKey)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            "시스템 플래그 조회 실패로 보안상 실행이 차단되었습니다. (Fail-Closed)",
        });
      }
      return next();
    }

    // 1. 긴급 비상 셧다운 킬스위치 점검
    const emergencyFlag = flags.find((f) => f.key === "emergency_killswitch");
    if (emergencyFlag?.isEnabled) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message:
          emergencyFlag.disabledMessage ||
          "현재 긴급 서버 점검이 진행 중입니다. 잠시 후 다시 접속해 주세요.",
      });
    }

    // 2. 개별 플래그 점검 (emergency_killswitch는 위에서 처리됨)
    if (flagKey !== "emergency_killswitch") {
      const targetFlag = flags.find((f) => f.key === flagKey);
      if (targetFlag && !targetFlag.isEnabled) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            targetFlag.disabledMessage ||
            "해당 기능이 일시 비활성화되었습니다.",
        });
      }
    }

    return next();
  });

export const flagGuardMiddleware = flagGuard;
