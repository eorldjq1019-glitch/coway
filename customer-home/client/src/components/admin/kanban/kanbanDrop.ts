import { LeadStage, canTransition } from "@shared/leadStage";
import { isWonStage } from "@shared/leadOutcome";
import { KanbanColumn, kanbanColumnOf, KANBAN_COLUMN_LABELS } from "../kanbanColumn";

export type DropTargetResult =
  | { ok: true; noop: true }
  | { ok: true; requiresChoice: true; choices: readonly ("on_hold" | "lost")[]; isWonLead?: boolean }
  | { ok: true; targetStage: LeadStage; stageLabel: string; requiresConfirmation?: boolean }
  | { ok: false; reason: string };

export function formatRo(word: string): string {
  if (!word) return "";
  const lastChar = word.charCodeAt(word.length - 1);
  if (lastChar < 0xac00 || lastChar > 0xd7a3) return `${word}로`;
  const jong = (lastChar - 0xac00) % 28;
  return jong === 0 || jong === 8 ? `${word}로` : `${word}으로`;
}

export function dropTarget(
  fromStage: string | null | undefined,
  toColumn: KanbanColumn
): DropTargetResult {
  const currentStage = (fromStage || "new") as LeadStage;
  const fromColumn = kanbanColumnOf(currentStage);

  // 1. 같은 열이면 아무 동작 없음
  if (fromColumn === toColumn) {
    return { ok: true, noop: true };
  }

  // 2. remote-request 열은 접수 경로 구분이라 단계가 아님 (놓기 불가)
  if (toColumn === "remote-request") {
    return {
      ok: false,
      reason: "비대면 요청 칸으로는 직접 옮길 수 없습니다(접수 경로 구분 전용입니다).",
    };
  }

  const fromLabel =
    fromColumn === "won" ? "계약 체결" : KANBAN_COLUMN_LABELS[fromColumn] || currentStage;

  // 3. lost 열: 사용자가 on_hold / lost 중 선택
  if (toColumn === "lost") {
    const canHold = canTransition(currentStage, "on_hold");
    const canLost = canTransition(currentStage, "lost");
    if (!canHold && !canLost) {
      return {
        ok: false,
        reason: `${fromLabel}에서 보류/취소로는 바로 옮길 수 없습니다(상세 창에서 단계를 바꿔 주세요).`,
      };
    }
    return {
      ok: true,
      requiresChoice: true,
      choices: ["on_hold", "lost"] as const,
      isWonLead: isWonStage(currentStage),
    };
  }

  // 4. 일반 열 목표 단계 매핑
  const targetMap: Record<"new" | "consulting" | "installation_review" | "won", LeadStage> = {
    new: "new",
    consulting: "consulting",
    installation_review: "installation_review",
    won: "won",
  };

  const targetStage = targetMap[toColumn];
  if (!canTransition(currentStage, targetStage)) {
    const toLabel = KANBAN_COLUMN_LABELS[toColumn] || targetStage;
    return {
      ok: false,
      reason: `${fromLabel}에서 ${formatRo(toLabel)}는 바로 옮길 수 없습니다(상세 창에서 단계를 바꿔 주세요).`,
    };
  }

  return {
    ok: true,
    targetStage,
    stageLabel: KANBAN_COLUMN_LABELS[toColumn],
    requiresConfirmation: toColumn === "won",
  };
}

export const SOURCE_LABELS: Record<string, string> = {
  form: "신청서",
  promo: "행사 페이지",
  store: "제품 페이지",
  agent: "AI 대리 접수",
  partner_application: "장팀장렌탈 지원",
  home_tour: "홈페이지",
  web: "홈페이지",
  direct: "직접 접수",
  meta_sheet: "메타 광고 시트",
  kakao_sheet: "카톡 상담 시트",
};

export function getLeadSourceLabel(source?: any): string {
  if (!source) return "기타";
  const rawKey =
    typeof source === "string"
      ? source
      : source.channel || source.cta || source.type || "";
  const normalized = String(rawKey).trim().toLowerCase();
  return SOURCE_LABELS[normalized] || "기타";
}
