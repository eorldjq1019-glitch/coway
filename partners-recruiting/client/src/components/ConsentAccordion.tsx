import React, { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export interface ConsentItem {
  key: string;
  required: boolean;
  label: string;
  body: string;
}

export interface ConsentAccordionProps {
  items: ConsentItem[];
  values: Record<string, boolean>;
  onChange: (key: string, value: boolean) => void;
  className?: string;
  hasError?: boolean;
  defaultOpen?: boolean;
}

export function ConsentAccordion({
  items,
  values,
  onChange,
  className = "",
  hasError,
  defaultOpen = false,
}: ConsentAccordionProps) {
  const masterRef = useRef<HTMLInputElement>(null);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [listOpen, setListOpen] = useState(defaultOpen);

  const allChecked = items.length > 0 && items.every((i) => Boolean(values[i.key]));
  const someChecked = items.some((i) => Boolean(values[i.key]));
  const isIndeterminate = someChecked && !allChecked;

  const requiredCount = items.filter((i) => i.required).length;
  const optionalCount = items.filter((i) => !i.required).length;

  useEffect(() => {
    if (masterRef.current) {
      masterRef.current.indeterminate = isIndeterminate;
    }
  }, [isIndeterminate]);

  const handleMasterToggle = () => {
    const nextState = !allChecked;
    if (nextState) {
      setListOpen(true);
    }
    items.forEach((item) => {
      onChange(item.key, nextState);
    });
  };

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const firstUncheckedRequiredKey = items.find((i) => i.required && !values[i.key])?.key;
  const hasUncheckedRequired = Boolean(firstUncheckedRequiredKey);

  return (
    <div className={`consent-accordion rounded-xl border border-border bg-card p-4 ${className}`}>
      <div
        className="flex items-center justify-between min-h-[44px] pb-3 border-b border-border cursor-pointer select-none"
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
        <div className="flex items-center gap-2 min-w-0 flex-1 min-h-[44px]">
          <input
            ref={masterRef}
            type="checkbox"
            checked={allChecked}
            onChange={handleMasterToggle}
            onClick={(e) => e.stopPropagation()}
            className="w-4 h-4 rounded border-input text-primary focus:ring-primary cursor-pointer shrink-0"
            aria-label="약관 전체 동의"
          />
          <strong className="text-sm font-bold text-foreground break-keep">약관 전체 동의</strong>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[11px] text-muted-foreground font-medium whitespace-nowrap">
            필수 {requiredCount} · 선택 {optionalCount}
          </span>
          <ChevronDown
            size={16}
            className={`text-muted-foreground transition-transform duration-200 motion-reduce:duration-0 ${
              listOpen ? "rotate-180" : ""
            }`}
          />
        </div>
      </div>

      {hasUncheckedRequired && (
        <p role="status" className="mt-2 text-[11px] font-medium text-muted-foreground">
          필수 약관에 동의해야 신청할 수 있어요. 눌러서 확인해 주세요.
        </p>
      )}

      <ul
        id="consent-items-list"
        className={`space-y-2.5 overflow-hidden transition-[max-height,opacity] duration-200 motion-reduce:duration-0 ${
          listOpen ? "max-h-[1200px] pt-3 opacity-100" : "max-h-0 pt-0 opacity-0 pointer-events-none invisible"
        }`}
        role="list"
      >
        {items.map((item) => {
          const isChecked = Boolean(values[item.key]);
          const isExpanded = Boolean(expandedKeys[item.key]);
          const isUncheckedRequired = item.key === firstUncheckedRequiredKey;
          const bodyId = `consent-body-${item.key}`;
          const labelId = `consent-item-${item.key}`;

          return (
            <li key={item.key} className="rounded-[12px] bg-muted/50 p-2.5 transition-colors">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 flex-1 min-w-0 min-h-[44px] py-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    id={`consent-checkbox-${item.key}`}
                    checked={isChecked}
                    onChange={(e) => onChange(item.key, e.target.checked)}
                    className="w-4 h-4 rounded border-input text-primary focus:ring-primary shrink-0"
                    aria-describedby={hasError && isUncheckedRequired ? `alert-${item.key}` : undefined}
                  />
                  <span id={labelId} className="text-xs text-foreground font-semibold whitespace-normal break-keep leading-snug">
                    <span className={`shrink-0 mr-1 ${item.required ? "text-foreground font-bold" : "text-muted-foreground"}`}>
                      [{item.required ? "필수" : "선택"}]
                    </span>
                    {item.label}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => toggleExpand(item.key)}
                  aria-expanded={isExpanded}
                  aria-controls={bodyId}
                  aria-label={`${item.label} 전문 ${isExpanded ? "접기" : "펼치기"}`}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-black/5 transition-colors shrink-0 cursor-pointer"
                >
                  <ChevronDown
                    size={16}
                    className={`transition-transform duration-200 motion-reduce:duration-0 ${isExpanded ? "rotate-180" : ""}`}
                  />
                </button>
              </div>

              {hasError && isUncheckedRequired && (
                <div id={`alert-${item.key}`} role="alert" className="mt-1 pl-6 text-[11px] font-medium text-red-500">
                  필수 동의 항목입니다.
                </div>
              )}

              <div
                id={bodyId}
                role="region"
                aria-labelledby={labelId}
                className={`overflow-hidden transition-[max-height] duration-200 motion-reduce:duration-0 ${
                  isExpanded ? "max-h-96 mt-2 pt-2 border-t border-border" : "max-h-0"
                }`}
              >
                <div className="text-[11px] text-muted-foreground leading-relaxed whitespace-pre-line p-2.5 bg-background rounded border border-border max-h-48 overflow-y-auto">
                  {item.body}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default ConsentAccordion;
