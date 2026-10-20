import { WON_STAGES } from "./leadOutcome.js";

export function isWonStage(stage: string | null | undefined): boolean {
  if (!stage) return false;
  return (WON_STAGES as readonly string[]).includes(stage);
}

/**
 * 상담이 처음 계약 단계(WON_STAGES)에 진입할 때 contractedAt 필드 패치 반환.
 * - 다음 단계(nextStage)가 계약 단계이고,
 * - 이전 단계(prevStage)가 계약 단계가 아니며,
 * - existingContractedAt 이 없으면 { contractedAt: now },
 * - 그 외의 경우 {} 반환.
 * (계약 -> 취소 -> 다시 계약인 경우 existingContractedAt이 보존되므로 최초 시각 유지)
 */
export function contractedAtPatch<T = Date>(
  prevStage?: string | null,
  nextStage?: string | null,
  existingContractedAt?: unknown,
  now?: T
): { contractedAt: T } | Record<string, never> {
  if (!isWonStage(nextStage)) {
    return {};
  }
  if (isWonStage(prevStage)) {
    return {};
  }
  if (existingContractedAt != null && existingContractedAt !== "") {
    return {};
  }
  const timestamp = (now !== undefined ? now : new Date()) as T;
  return { contractedAt: timestamp };
}
