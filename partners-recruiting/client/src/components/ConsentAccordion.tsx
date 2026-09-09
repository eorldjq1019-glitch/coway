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
}

export function ConsentAccordion({
  items,
  values,
  onChange,
  className = "",
  hasError,
}: ConsentAccordionProps) {
  const masterRef = useRef<HTMLInputElement>(null);
  const prevValuesRef = useRef(values);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [listOpen, setListOpen] = useState(false);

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

  useEffect(() => {
    if (hasError) {
      setListOpen(true);
      return;
    }
    if (prevValuesRef.current !== values) {
      prevValuesRef.current = values;
      const hasUncheckedRequired = items.some((i) => i.required && !values[i.key]);
      if (hasUncheckedRequired) {
        setListOpen(true);
      }
    }
  }, [hasError, values, items]);

  const handleMasterToggle = () => {
    const nextState = !allChecked;
    items.forEach((item) => {
      onChange(item.key, nextState);
    });
  };

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const firstUncheckedRequiredKey = items.find((i) => i.required && !values[i.key])?.key;

  return (
    <div className={`consent-accordion rounded-[20px] border border-[oklab(0_0_0/0.08)] bg-white p-4 ${className}`}>
      <div
        className="flex items-center justify-between pb-3 border-b border-[oklab(0_0_0/0.06)] cursor-pointer select-none"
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
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <input
            ref={masterRef}
            type="checkbox"
            checked={allChecked}
            onChange={handleMasterToggle}
            onClick={(e) => e.stopPropagation()}
            className="w-4 h-4 rounded border-gray-300 text-[#08304c] focus:ring-[#08304c] cursor-pointer"
            aria-label="약관 전체 동의"
          />
          <strong className="text-sm font-bold text-[#08304c] break-keep">약관 전체 동의</strong>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[11px] text-[#08304c]/70 font-medium whitespace-nowrap">
            필수 {requiredCount} · 선택 {optionalCount}
          </span>
          <ChevronDown
            size={16}
            className={`text-[#08304c]/70 transition-transform duration-200 motion-reduce:duration-0 ${
              listOpen ? "rotate-180" : ""
            }`}
          />
        </div>
      </div>

      <ul
        id="consent-items-list"
        className={`space-y-2.5 overflow-hidden transition-[max-height,opacity] duration-200 motion-reduce:duration-0 ${
          listOpen ? "max-h-[1200px] pt-3 opacity-100" : "max-h-0 pt-0 opacity-0 pointer-events-none"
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
            <li key={item.key} className="rounded-[12px] bg-[#f8fafc] p-2.5 transition-colors">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    id={`consent-checkbox-${item.key}`}
                    checked={isChecked}
                    onChange={(e) => onChange(item.key, e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-[#08304c] focus:ring-[#08304c] shrink-0"
                    aria-describedby={isUncheckedRequired ? `alert-${item.key}` : undefined}
                  />
                  <span id={labelId} className="text-xs text-[#08304c] font-semibold whitespace-normal break-keep leading-snug">
                    <span className={`shrink-0 mr-1 ${item.required ? "text-[#08304c] font-bold" : "text-[#08304c]/70"}`}>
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
                  className="p-1 rounded text-[#08304c]/70 hover:text-[#08304c] hover:bg-black/5 transition-colors shrink-0 cursor-pointer"
                >
                  <ChevronDown
                    size={16}
                    className={`transition-transform duration-200 motion-reduce:duration-0 ${isExpanded ? "rotate-180" : ""}`}
                  />
                </button>
              </div>

              {isUncheckedRequired && (
                <div id={`alert-${item.key}`} role="alert" className="mt-1 pl-6 text-[11px] font-medium text-red-500">
                  필수 동의 항목입니다.
                </div>
              )}

              <div
                id={bodyId}
                role="region"
                aria-labelledby={labelId}
                className={`overflow-hidden transition-[max-height] duration-200 motion-reduce:duration-0 ${
                  isExpanded ? "max-h-96 mt-2 pt-2 border-t border-[oklab(0_0_0/0.06)]" : "max-h-0"
                }`}
              >
                <div className="text-[11px] text-[#08304c]/80 leading-relaxed whitespace-pre-line p-2.5 bg-white rounded border border-[oklab(0_0_0/0.04)] max-h-48 overflow-y-auto">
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
