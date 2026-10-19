import React, { useMemo } from "react";
import { Clock, History } from "lucide-react";
import { fmtKst } from "@/lib/adminDate";

export type HistoryNote = {
  id: string;
  body: string;
  createdAt: Date | string;
  authorName?: string | null;
};

export type HistoryEvent = {
  id: string;
  eventType: string;
  detail?: string | null;
  createdAt: Date | string;
  actorUserId?: string | null;
};

interface PartnerLeadHistoryProps {
  notes?: HistoryNote[];
  events?: HistoryEvent[];
}

type UnifiedItem = {
  id: string;
  kind: "note" | "event";
  createdAt: Date | string;
  author: string;
  content: string;
};

const TEXT_CONSTANTS = {
  sectionTitle: "상담 및 변경 이력",
  emptyHistory: "기록된 메모나 이력이 없습니다.",
  defaultAuthor: "상담원",
  systemAuthor: "시스템",
  badgeNote: "메모",
  badgeEvent: "이력",
};

export const PartnerLeadHistory: React.FC<PartnerLeadHistoryProps> = ({ notes = [], events = [] }) => {
  const items = useMemo(() => {
    const list: UnifiedItem[] = [];
    for (const n of notes) {
      list.push({
        id: `note-${n.id}`,
        kind: "note",
        createdAt: n.createdAt,
        author: n.authorName || TEXT_CONSTANTS.defaultAuthor,
        content: n.body,
      });
    }
    for (const e of events) {
      list.push({
        id: `event-${e.id}`,
        kind: "event",
        createdAt: e.createdAt,
        author: e.actorUserId || TEXT_CONSTANTS.systemAuthor,
        content: e.detail || e.eventType,
      });
    }
    return list.sort((a, b) => {
      const aT = new Date(a.createdAt).getTime() || 0;
      const bT = new Date(b.createdAt).getTime() || 0;
      return bT - aT;
    });
  }, [notes, events]);

  return (
    <section className="partner-lead-history" style={{ marginTop: "16px", borderTop: "1px solid var(--admin-card-border)", paddingTop: "14px" }}>
      <h3 style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", fontWeight: 600, margin: "0 0 10px 0" }}>
        <History size={15} /> {TEXT_CONSTANTS.sectionTitle} ({items.length})
      </h3>
      {items.length === 0 ? (
        <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: 0 }}>
          {TEXT_CONSTANTS.emptyHistory}
        </p>
      ) : (
        <div className="history-items-list" style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "280px", overflowY: "auto" }}>
          {items.map((item) => (
            <div
              key={item.id}
              style={{
                background: "var(--admin-card)",
                border: "1px solid var(--admin-card-border)",
                borderRadius: "6px",
                padding: "8px 10px",
                fontSize: "12px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px", gap: "6px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span
                    style={{
                      fontSize: "10px",
                      padding: "1px 5px",
                      borderRadius: "3px",
                      fontWeight: 600,
                      background: item.kind === "note" ? "var(--admin-accent-glow)" : "var(--admin-bg)",
                      color: item.kind === "note" ? "var(--admin-accent-text)" : "var(--admin-text-muted)",
                      border: "1px solid var(--admin-card-border)",
                    }}
                  >
                    {item.kind === "note" ? TEXT_CONSTANTS.badgeNote : TEXT_CONSTANTS.badgeEvent}
                  </span>
                  <strong style={{ fontSize: "11px", color: "var(--admin-text-main)" }}>{item.author}</strong>
                </div>
                <span style={{ fontSize: "10px", color: "var(--admin-text-muted)", display: "flex", alignItems: "center", gap: "3px" }}>
                  <Clock size={11} /> {fmtKst(item.createdAt)}
                </span>
              </div>
              <p style={{ margin: 0, wordBreak: "break-word", whiteSpace: "pre-wrap", color: "var(--admin-text-main)", fontSize: "11px" }}>
                {item.content}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
