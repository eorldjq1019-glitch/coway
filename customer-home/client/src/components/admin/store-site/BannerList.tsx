import React from "react";
import { ChevronUp, ChevronDown, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StoreBanner, StoreBannerKind } from "@shared/storeTypes";
import { bannerKindLabel, isBannerActive } from "@/lib/storeSiteAdminLogic";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";

interface BannerListProps {
  banners: StoreBanner[];
  selectedKind: StoreBannerKind | "all";
  onSelectKind: (kind: StoreBannerKind | "all") => void;
  onEdit: (b: StoreBanner) => void;
  onDelete: (b: StoreBanner) => void;
  onMove: (kind: StoreBannerKind, id: string, dir: "up" | "down") => void;
  disabled?: boolean;
}

const KINDS: Array<StoreBannerKind | "all"> = [
  "all",
  "hero",
  "benefit",
  "recommend",
  "video",
  "gift",
];

export function BannerList({
  banners,
  selectedKind,
  onSelectKind,
  onEdit,
  onDelete,
  onMove,
  disabled = false,
}: BannerListProps) {
  const filtered = selectedKind === "all" ? banners : banners.filter((b) => b.kind === selectedKind);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1 border-b pb-2 border-[var(--admin-border)]">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onSelectKind(k)}
            className={`px-3 py-1 text-xs rounded-md font-medium transition-colors ${
              selectedKind === k
                ? "bg-[var(--admin-primary-soft,#f1f5f9)] text-[var(--admin-text-main)] font-semibold"
                : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-hover-bg,#f8fafc)]"
            }`}
          >
            {k === "all" ? STORE_SITE_TEXT.bannerKindAll : bannerKindLabel(k)}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--admin-text-muted)]">
            등록된 배너가 없습니다.
          </div>
        ) : (
          filtered.map((b, idx) => {
            const active = isBannerActive(b);
            return (
              <div
                key={b.id}
                className="flex items-center justify-between p-3 rounded-lg border bg-[var(--admin-card-bg)] border-[var(--admin-border)] gap-3 text-xs"
              >
                <div className="flex items-center gap-3 truncate min-w-0">
                  <div className="w-16 h-10 rounded overflow-hidden shrink-0 bg-muted/30 border border-[var(--admin-border)]">
                    <img
                      src={b.imageUrl}
                      alt={b.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5 truncate min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold px-1.5 py-0.2 rounded bg-muted">
                        {bannerKindLabel(b.kind)}
                      </span>
                      <span
                        className={`text-[11px] px-1.5 py-0.2 rounded font-medium ${
                          active
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "bg-muted text-[var(--admin-text-muted)]"
                        }`}
                      >
                        {active ? STORE_SITE_TEXT.bannerActiveBadge : STORE_SITE_TEXT.bannerInactiveBadge}
                      </span>
                      <span className="font-semibold truncate text-[var(--admin-text-main)]">
                        {b.title}
                      </span>
                    </div>
                    {b.subtitle && (
                      <span className="text-[11px] text-[var(--admin-text-muted)] truncate">
                        {b.subtitle}
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-[var(--admin-text-muted)] truncate">
                      {b.linkUrl}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title={STORE_SITE_TEXT.moveUp}
                    disabled={disabled || idx === 0}
                    onClick={() => onMove(b.kind, b.id, "up")}
                    className="p-1 rounded hover:bg-[var(--admin-hover-bg,#f1f5f9)] text-[var(--admin-text-muted)] disabled:opacity-30"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title={STORE_SITE_TEXT.moveDown}
                    disabled={disabled || idx === filtered.length - 1}
                    onClick={() => onMove(b.kind, b.id, "down")}
                    className="p-1 rounded hover:bg-[var(--admin-hover-bg,#f1f5f9)] text-[var(--admin-text-muted)] disabled:opacity-30"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs px-2"
                    onClick={() => onEdit(b)}
                    disabled={disabled}
                  >
                    <Edit className="w-3 h-3 mr-1" />
                    수정
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="h-7 text-xs px-2"
                    onClick={() => onDelete(b)}
                    disabled={disabled}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
