import React, { useRef, useEffect, useState, useMemo } from "react";
import { ChevronDown } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

export interface ConsentAccordionItem {
  key: string;
  required: boolean;
  label: string;
  body: string;
}

export interface ConsentAccordionProps {
  items: ConsentAccordionItem[];
  values: Record<string, boolean>;
  onChange: (key: string, checked: boolean) => void;
  className?: string;
  hasError?: boolean;
}

export function ConsentAccordion({ items, values, onChange, className = "", hasError }: ConsentAccordionProps) {
  const { t } = useI18n();
  const effectiveItems = useMemo(() => items.filter((i) => i.key !== "night"), [items]);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [listOpen, setListOpen] = useState(false);
  const masterRef = useRef<HTMLInputElement | null>(null);
  const prevValuesRef = useRef(values);

  const allChecked = effectiveItems.length > 0 && effectiveItems.every((i) => Boolean(values[i.key]));
  const someChecked = effectiveItems.some((i) => Boolean(values[i.key]));
  const isIndeterminate = someChecked && !allChecked;

  const requiredCount = effectiveItems.filter((i) => i.required).length;
  const optionalCount = effectiveItems.filter((i) => !i.required).length;

  useEffect(() => {
    if (masterRef.current) masterRef.current.indeterminate = isIndeterminate;
  }, [isIndeterminate]);

  useEffect(() => {
    if (hasError) { setListOpen(true); return; }
    if (prevValuesRef.current !== values) {
      prevValuesRef.current = values;
      const hasUncheckedRequired = effectiveItems.some((i) => i.required && !values[i.key]);
      if (hasUncheckedRequired) setListOpen(true);
    }
  }, [hasError, values, effectiveItems]);

  const handleMasterToggle = () => {
    const next = !allChecked;
    effectiveItems.forEach((item) => onChange(item.key, next));
  };

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const firstUncheckedRequired = effectiveItems.find((i) => i.required && !values[i.key]);
  const prefersReducedMotion = typeof window !== "undefined" && window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  return (
    <div className={`consent-accordion-wrap space-y-2 text-xs ${className}`}>
      {/* 마스터 전체 동의 */}
      <div
        className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/90 px-3.5 py-2.5 shadow-sm cursor-pointer select-none"
        onClick={() => setListOpen((prev) => !prev)}
        aria-expanded={listOpen}
        aria-controls="consent-items-list"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setListOpen((prev) => !prev);
          }
        }}
      >
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <input
            ref={masterRef}
            type="checkbox"
            id="consent-master-all"
            className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-cyan-500 focus:ring-cyan-500/30 cursor-pointer"
            checked={allChecked}
            onChange={handleMasterToggle}
            onClick={(e) => e.stopPropagation()}
            aria-label={t("legal.consent.all", { defaultValue: "전체 동의 (선택 항목 포함)" })}
          />
          <strong className="font-bold text-slate-100 select-none text-[13px] break-keep">
            {t("legal.consent.all", { defaultValue: "전체 동의 (선택 항목 포함)" })}
          </strong>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] text-slate-400 font-medium whitespace-nowrap">
            필수 {requiredCount} · 선택 {optionalCount}
          </span>
          <ChevronDown
            size={14}
            className={`text-slate-400 transition-transform duration-200 ${listOpen ? "rotate-180" : ""}`}
          />
        </div>
      </div>

      {/* 개별 항목 목록 */}
      <div
        id="consent-items-list"
        className="space-y-1.5 rounded-lg border border-slate-800/80 bg-slate-950/40 p-2 overflow-hidden transition-all"
        style={{
          maxHeight: listOpen ? "1200px" : "0px",
          paddingTop: listOpen ? undefined : "0px",
          paddingBottom: listOpen ? undefined : "0px",
          opacity: listOpen ? 1 : 0,
          pointerEvents: listOpen ? "auto" : "none",
          borderWidth: listOpen ? "1px" : "0px",
          transitionDuration: prefersReducedMotion ? "0ms" : "200ms",
        }}
      >
        {effectiveItems.map((item) => {
          const isChecked = Boolean(values[item.key]);
          const isExpanded = Boolean(expandedKeys[item.key]);
          const isAlert = firstUncheckedRequired?.key === item.key;
          const prefix = item.required ? "[필수] " : "[선택] ";
          const displayLabel = item.label.startsWith("[필수]") || item.label.startsWith("[선택]")
            ? item.label
            : `${prefix}${item.label}`;

          return (
            <div key={item.key} className="rounded-md border border-slate-800/60 bg-slate-900/50 p-2 transition-colors">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-1 items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    id={`consent-item-${item.key}`}
                    className="h-3.5 w-3.5 flex-shrink-0 rounded border-slate-700 bg-slate-950 text-cyan-500 focus:ring-cyan-500/30 cursor-pointer"
                    checked={isChecked}
                    onChange={(e) => onChange(item.key, e.target.checked)}
                  />
                  <label htmlFor={`consent-item-${item.key}`} className="flex-1 cursor-pointer select-none text-[12px] text-slate-300 leading-snug line-clamp-2">
                    <span className={item.required ? "font-semibold text-slate-100" : "text-slate-400"}>
                      {displayLabel}
                    </span>
                  </label>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {isAlert && (
                    <span role="alert" className="rounded bg-rose-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-rose-400 border border-rose-500/20">
                      {t("legal.consent.requiredAlert", { defaultValue: "필수 항목입니다" })}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={`consent-body-${item.key}`}
                    aria-label={`${displayLabel} 전문 보기`}
                    onClick={() => toggleExpand(item.key)}
                    className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
                  >
                    <ChevronDown size={14} className={`transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                  </button>
                </div>
              </div>

              <div
                id={`consent-body-${item.key}`}
                className="overflow-hidden transition-all"
                style={{
                  maxHeight: isExpanded ? "400px" : "0px",
                  transitionDuration: prefersReducedMotion ? "0ms" : "200ms",
                }}
              >
                <div className="mt-2 rounded bg-slate-950/80 p-2.5 text-[11px] leading-relaxed text-slate-400 whitespace-pre-line border border-slate-800/40">
                  {item.body}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
export default ConsentAccordion;
