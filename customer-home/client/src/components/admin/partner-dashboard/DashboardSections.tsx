import React from "react";
import { adminPath } from "@/lib/adminPath";
import { PARTNER_DASHBOARD_TEXT as T } from "./partnerDashboardTexts";

const kstFollowUpFmt = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function waitedLabel(iso: string | null, nowMs = Date.now()): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const diff = Math.max(0, nowMs - ms);
  const hours = Math.floor(diff / 3600_000);
  if (hours < 1) return T.waitedJustNow;
  if (hours < 24) return T.waitedHours(hours);
  return T.waitedDays(Math.floor(hours / 24));
}

const STEP_LABELS: Record<"not_contacted" | "contacted" | "guiding" | "other", string> = {
  not_contacted: T.stepNotContacted,
  contacted: T.stepContacted,
  guiding: T.stepGuiding,
  other: T.stepOther,
};

export interface WaitingItem {
  id: string;
  maskedName: string;
  step: "not_contacted" | "contacted" | "guiding" | "other";
  createdAt: string | null;
  nextFollowUpAt: string | null;
}

export function WaitingList({ items, onSelect }: { items: WaitingItem[]; onSelect: (href: string) => void }) {
  return (
    <section className="pdash-card">
      <div className="pdash-card-head">
        <h2 className="pdash-card-title">{T.waitingTitle}</h2>
        <span className="pdash-card-meta">{T.waitingMeta}</span>
      </div>
      {items.length === 0 ? (
        <p className="pdash-empty">{T.waitingEmpty}</p>
      ) : (
        <div className="pdash-wait-list">
          {items.map((w) => {
            const followUp = w.nextFollowUpAt ? kstFollowUpFmt.format(new Date(w.nextFollowUpAt)) : null;
            return (
              <button
                key={w.id}
                type="button"
                className="pdash-wait-btn"
                onClick={() => onSelect(`${adminPath("/partner-leads")}?id=${encodeURIComponent(w.id)}`)}
              >
                <span className="pdash-wait-left">
                  <span className="pdash-wait-name">{w.maskedName}</span>
                  <span className="pdash-badge">{STEP_LABELS[w.step]}</span>
                </span>
                <span className="pdash-wait-right">
                  {waitedLabel(w.createdAt)}
                  {followUp ? T.nextFollowUp(followUp) : ""}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
