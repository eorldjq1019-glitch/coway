import React, { useState } from "react";
import { trpc } from "../../lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { Search, Bookmark, BookmarkPlus, X, Trash2 } from "lucide-react";

export interface LeadSearchBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  status: string[];
  onStatusChange: (status: string[]) => void;
  onSearch?: () => void;
  onReset?: () => void;
}

export const LeadSearchBar: React.FC<LeadSearchBarProps> = ({
  query,
  onQueryChange,
  status,
  onStatusChange,
  onSearch,
  onReset,
}) => {
  const { t } = useI18n();
  const [filterName, setFilterName] = useState("");
  const [showSaveModal, setShowSaveModal] = useState(false);

  const filtersQuery = trpc.leadSearch.listFilters.useQuery();
  const saveFilterMut = trpc.leadSearch.saveFilter.useMutation();
  const deleteFilterMut = trpc.leadSearch.deleteFilter.useMutation();

  const stageOptions = [
    { key: "new", label: t("leadSearch.stageNew") },
    { key: "consulting", label: t("leadSearch.stageConsulting") },
    { key: "quote_sent", label: t("leadSearch.stageQuote") },
    { key: "won", label: t("leadSearch.stageWon") },
    { key: "cancelled", label: t("leadSearch.stageCancelled") },
  ];

  const handleToggleStatus = (st: string) => {
    if (status.includes(st)) {
      onStatusChange(status.filter((s) => s !== st));
    } else {
      onStatusChange([...status, st]);
    }
  };

  const handleSaveFilter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filterName.trim()) return;
    await saveFilterMut.mutateAsync({
      name: filterName.trim(),
      criteria: { query, status },
    });
    setFilterName("");
    setShowSaveModal(false);
    filtersQuery.refetch();
  };

  const handleApplyFilter = (saved: any) => {
    if (saved.criteria?.query !== undefined) onQueryChange(saved.criteria.query);
    if (Array.isArray(saved.criteria?.status)) onStatusChange(saved.criteria.status);
    onSearch?.();
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 backdrop-blur-sm">
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onSearch?.()}
            placeholder={t("leadSearch.placeholder")}
            className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] py-2 pl-9 pr-3 text-xs text-[var(--admin-text-main)] placeholder-[var(--admin-text-muted)] focus:border-[var(--admin-accent)] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSaveModal(true)}
            title={t("leadSearch.saveFilter")}
            className="flex items-center gap-1 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-2 text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
            <span className="hidden sm:inline">{t("leadSearch.saveFilter")}</span>
          </button>

          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 저장된 필터 칩 목록 (삭제 버튼 포함) */}
      {(filtersQuery.data || []).length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="mr-1 flex items-center gap-1 text-[11px] font-medium text-[var(--admin-text-muted)]">
            <Bookmark className="h-3 w-3 text-[var(--admin-accent-text)]" />
            {t("leadSearch.savedFilters")}:
          </span>
          {(filtersQuery.data || []).map((f) => (
            <div
              key={f.id}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2 py-0.5 text-[11px] text-[var(--admin-text-main)]"
            >
              <button
                type="button"
                onClick={() => handleApplyFilter(f)}
                className="hover:text-[var(--admin-accent-text)]"
              >
                {f.name}
              </button>
              <button
                type="button"
                aria-label={t("leadSearch.deleteFilter")}
                onClick={async () => {
                  if (typeof window !== "undefined" && window.confirm && !window.confirm(t("leadSearch.deleteFilterConfirm") || "필터를 삭제하시겠습니까?")) return;
                  await deleteFilterMut.mutateAsync({ filterId: f.id });
                  filtersQuery.refetch();
                }}
                className="ml-0.5 text-[var(--admin-text-muted)] hover:text-[var(--admin-danger-text)]"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 상태 필터 칩 */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="mr-1 text-[11px] font-medium text-[var(--admin-text-muted)]">{t("leadSearch.statusFilter")}:</span>
        {stageOptions.map((opt) => {
          const isSelected = status.includes(opt.key);
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => handleToggleStatus(opt.key)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                isSelected
                  ? "bg-[var(--admin-accent-glow)] text-[var(--admin-accent-text)] ring-1 ring-[var(--admin-card-border)]"
                  : "bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* 필터 저장 모달 */}
      {showSaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 shadow-2xl">
            <h4 className="text-sm font-semibold text-[var(--admin-text-main)]">{t("leadSearch.saveFilterModalTitle")}</h4>
            <form onSubmit={handleSaveFilter} className="mt-3 space-y-3">
              <input
                type="text"
                value={filterName}
                onChange={(e) => setFilterName(e.target.value)}
                placeholder={t("leadSearch.filterNamePlaceholder")}
                required
                className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2.5 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className="rounded-lg px-3 py-1.5 text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
                >
                  {t("leadSearch.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={saveFilterMut.isPending || !filterName.trim()}
                  className="rounded-lg bg-[var(--admin-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50"
                >
                  {t("leadSearch.confirm")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default LeadSearchBar;
