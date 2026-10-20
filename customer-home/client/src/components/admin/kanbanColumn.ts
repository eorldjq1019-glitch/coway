export type KanbanColumn = "new" | "remote-request" | "consulting" | "installation_review" | "won" | "lost";

export const KANBAN_COLUMN_LABELS: Record<KanbanColumn, string> = {
  new: "신규 접수",
  "remote-request": "비대면 요청",
  consulting: "통화 상담 중",
  installation_review: "실측/방문 예약",
  won: "계약 체결",
  lost: "보류/취소",
};

const MAP: Record<string, KanbanColumn> = {
  "remote-request": "remote-request",
  consulting: "consulting", quote_sent: "consulting",
  installation_review: "installation_review", "submitted-to-hq": "installation_review", "hq-review": "installation_review", "contract-sent": "installation_review", "install-scheduled": "installation_review",
  won: "won", installed: "won",
  lost: "lost", on_hold: "lost", expired: "lost",
};

export function kanbanColumnOf(stage?: string | null): KanbanColumn {
  return (stage && MAP[stage]) || "new";
}
