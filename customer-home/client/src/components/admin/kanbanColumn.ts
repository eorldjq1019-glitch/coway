export type KanbanColumn = "new" | "remote-request" | "consulting" | "installation_review" | "won" | "lost";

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
