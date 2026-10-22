import { type AlertEvent, type AlertPort } from "./types.js";

function safeLogAlert(type: string, e: AlertEvent): void {
  // PII 및 payload 원문 유출 방지: id, kind, code만 안전 로깅
  const payload = {
    alert: type,
    id: String(e.id),
    kind: String(e.kind),
    code: String(e.code),
  };
  console.error(`[DS_REPLAY_ALERT:${type}]`, JSON.stringify(payload));
}

export function createAlertPort(hooks?: Partial<AlertPort>): AlertPort {
  const invokeSafe = async (
    type: keyof AlertPort,
    e: AlertEvent
  ): Promise<void> => {
    safeLogAlert(type, e);
    const hook = hooks?.[type];
    if (typeof hook === "function") {
      try {
        await hook(e);
      } catch (err) {
        // 경보 훅 실패가 엔진 트랜잭션/재생 결과를 되돌리거나 중단시키지 않음
        console.error(`[DS_REPLAY_ALERT_HOOK_FAIL:${type}]`, err);
      }
    }
  };

  return {
    poison(e: AlertEvent) {
      return invokeSafe("poison", e);
    },
    markerMismatch(e: AlertEvent) {
      return invokeSafe("markerMismatch", e);
    },
    fenceStale(e: AlertEvent) {
      return invokeSafe("fenceStale", e);
    },
    conflict(e: AlertEvent) {
      return invokeSafe("conflict", e);
    },
  };
}
