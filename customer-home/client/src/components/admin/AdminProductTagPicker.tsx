import React from "react";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { OPS_MONITOR_TEXT } from "@/lib/opsMonitorText";

export interface AdminProductTagPickerProps {
  value: string;
  onChange: (v: string) => void;
}

const RESIDENTIAL_TAGS = ["원룸", "투룸", "다가구"] as const;

export const AdminProductTagPicker: React.FC<AdminProductTagPickerProps> = ({
  value,
  onChange,
}) => {
  const { data: tagDict, error } = trpc.adminOps.tags.useQuery(undefined, {
    retry: false,
  });

  const currentTags = value
    ? value
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  if (error) {
    return (
      <div className="space-y-1.5">
        <p className="text-[11px] text-[var(--admin-danger-text)]">
          {OPS_MONITOR_TEXT.tagLoadFail}
        </p>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={OPS_MONITOR_TEXT.tagPlaceholder}
        />
      </div>
    );
  }

  const knownSet = new Set(
    (tagDict ?? []).flatMap((it: any) => [it.slug, it.label])
  );

  const activeTags = (tagDict ?? []).filter(
    (item: any) =>
      item.active !== 0 &&
      !RESIDENTIAL_TAGS.includes(item.slug as any) &&
      !RESIDENTIAL_TAGS.includes(item.label as any)
  );

  const outsideTags = currentTags.filter(
    (t) => !RESIDENTIAL_TAGS.includes(t as any) && !knownSet.has(t)
  );

  const handleToggleChip = (slug: string, label: string, isSelected: boolean) => {
    if (isSelected) {
      const next = currentTags.filter((t) => t !== slug && t !== label);
      onChange(next.join(", "));
    } else {
      if (value.trim() === "") {
        onChange(["원룸", "투룸", "다가구", slug].join(", "));
      } else {
        onChange([...currentTags, slug].join(", "));
      }
    }
  };

  const handleRemoveOutsideTag = (tag: string) => {
    const next = currentTags.filter((t) => t !== tag);
    onChange(next.join(", "));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {activeTags.map((item: any) => {
          const isSelected =
            currentTags.includes(item.slug) || currentTags.includes(item.label);
          return (
            <button
              key={item.slug}
              type="button"
              aria-pressed={isSelected}
              data-selected={isSelected}
              onClick={() => handleToggleChip(item.slug, item.label, isSelected)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors border ${
                isSelected
                  ? "border-[var(--admin-accent-border)] bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]"
                  : "border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {outsideTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {outsideTags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] px-2.5 py-0.5 text-[11px] text-[var(--admin-warning-text)]"
            >
              <span>{tag}</span>
              <span className="text-[11px] opacity-75">
                ({OPS_MONITOR_TEXT.tagOutside})
              </span>
              <button
                type="button"
                onClick={() => handleRemoveOutsideTag(tag)}
                aria-label={`${tag} 삭제`}
                className="ml-0.5 text-[11px] leading-none hover:text-[var(--admin-danger-text)]"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminProductTagPicker;
