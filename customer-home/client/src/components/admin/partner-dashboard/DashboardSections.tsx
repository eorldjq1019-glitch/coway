import React from "react";
import { adminPath } from "@/lib/adminPath";
import { PARTNER_DASHBOARD_TEXT as T } from "./partnerDashboardTexts";

const fmtNum = (n: number) => new Intl.NumberFormat("ko-KR").format(n);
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

export interface FunnelData {
  visitors: number | null;
  applyStarts: number | null;
  applySubmits: number | null;
  approved: number;
}

export function FunnelCard({ funnel }: { funnel: FunnelData }) {
  const rows: Array<{ label: string; value: number | null }> = [
    { label: T.funnelVisitors, value: funnel.visitors },
    { label: T.funnelApplyStarts, value: funnel.applyStarts },
    { label: T.funnelApplySubmits, value: funnel.applySubmits },
    { label: T.funnelApproved, value: funnel.approved },
  ];
  const nums = rows.map((r) => r.value).filter((v): v is number => v !== null);
  const max = Math.max(1, ...nums);

  let worstDrop: { from: string; to: string; pct: number } | null = null;
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i].value;
    const b = rows[i + 1].value;
    if (a !== null && b !== null && a > 0) {
      const pct = Math.max(0, Math.round(((a - b) / a) * 100));
      if (!worstDrop || pct > worstDrop.pct) {
        worstDrop = { from: rows[i].label, to: rows[i + 1].label, pct };
      }
    }
  }

  return (
    <section className="pdash-card">
      <div className="pdash-card-head">
        <h2 className="pdash-card-title">{T.funnelTitle}</h2>
      </div>
      <div className="pdash-bar-list">
        {rows.map((r) => {
          const pct = r.value !== null ? Math.round((r.value / max) * 100) : 0;
          return (
            <div key={r.label} className="pdash-bar-row">
              <span>{r.label}</span>
              <div className="pdash-bar-track">
                <div className="pdash-bar-fill" style={{ width: `${pct}%` }} />
              </div>
              <span>{r.value !== null ? T.countUnit(fmtNum(r.value)) : T.allScopeOnly}</span>
            </div>
          );
        })}
      </div>
      {worstDrop ? (
        <p className="pdash-dropoff">{T.worstDrop(worstDrop.from, worstDrop.to, worstDrop.pct)}</p>
      ) : null}
    </section>
  );
}

export function SourcesCard({
  sources,
  total,
}: {
  sources: Array<{ label: string; count: number }>;
  total: number;
}) {
  const max = Math.max(1, ...sources.map((s) => s.count));
  return (
    <section className="pdash-card">
      <div className="pdash-card-head">
        <h2 className="pdash-card-title">{T.sourcesTitle}</h2>
        <span className="pdash-card-meta">{T.sourcesTotal(fmtNum(total))}</span>
      </div>
      {sources.length === 0 ? (
        <p className="pdash-empty">{T.sourcesEmpty}</p>
      ) : (
        <div className="pdash-bar-list">
          {sources.map((s) => (
            <div key={s.label} className="pdash-bar-row">
              <span>{s.label}</span>
              <div className="pdash-bar-track">
                <div className="pdash-bar-fill" style={{ width: `${Math.round((s.count / max) * 100)}%` }} />
              </div>
              <span>{T.countUnit(fmtNum(s.count))}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
