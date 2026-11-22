import React, { useEffect, useRef } from "react";
import { PARTNER_DASHBOARD_TEXT as T } from "./partnerDashboardTexts";
import type { TrendItem } from "./trendItems";

interface Props {
  title: string;
  items: TrendItem[];
  on: Record<string, boolean>;
  onToggle: (key: string) => void;
  onToggleAll: (keys: string[], next: boolean) => void;
  note?: string | null;
  format: (n: number) => string;
}

export function TrendItemCard({ title, items, on, onToggle, onToggleAll, note, format }: Props) {
  const avail = items.filter((it) => it.total !== null);
  const checkedCount = avail.filter((it) => on[it.key]).length;
  const all = avail.length > 0 && checkedCount === avail.length;
  const some = checkedCount > 0 && !all;
  const headRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (headRef.current) headRef.current.indeterminate = some;
  }, [some]);

  return (
    <section className="ptrend-card">
      <label className="ptrend-card-head">
        <input
          ref={headRef}
          type="checkbox"
          checked={all}
          disabled={avail.length === 0}
          onChange={() => onToggleAll(avail.map((it) => it.key), !all)}
        />
        <span className="ptrend-card-title">{title}</span>
        <span className="ptrend-card-count">{T.trendOnCount(checkedCount, avail.length)}</span>
      </label>
      {items.map((it) => {
        const disabled = it.total === null;
        return (
          <label key={it.key} className="ptrend-item" aria-disabled={disabled || undefined}>
            <input type="checkbox" checked={!disabled && Boolean(on[it.key])} disabled={disabled} onChange={() => onToggle(it.key)} />
            <span className="ptrend-dot" style={{ background: it.color }} aria-hidden="true" />
            <span className="ptrend-item-text">
              <span className="ptrend-name">{it.name}</span>
              <span className="ptrend-desc">{it.desc}</span>
            </span>
            <span className="ptrend-total">{it.total === null ? T.allScopeOnly : T.trendCount(format(it.total))}</span>
          </label>
        );
      })}
      {note ? <p className="ptrend-note">{note}</p> : null}
    </section>
  );
}
