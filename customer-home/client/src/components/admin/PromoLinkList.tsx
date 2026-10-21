import React, { useState } from "react";
import { Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { PROMO_LINK_TEXTS } from "@/lib/promoLinkTexts";

const PAGE_SIZE = 20;

export interface PromoLinkListProps {
  className?: string;
}

export const PromoLinkList: React.FC<PromoLinkListProps> = ({ className = "" }) => {
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const { data: links = [], isLoading } = trpc.promoLink.list.useQuery(undefined, {
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });

  const totalPages = Math.max(1, Math.ceil(links.length / PAGE_SIZE));
  const visibleLinks = links.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const visibleSlugs = visibleLinks.map((l) => l.slug);

  const { data: countsMap = {} } = trpc.promoLink.counts.useQuery(
    { slugs: visibleSlugs },
    {
      enabled: visibleSlugs.length > 0,
      refetchOnWindowFocus: false,
      staleTime: 60_000,
    }
  );

  const getFullUrl = (slug: string, source?: string, medium?: string, campaign?: string) => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://coway.cowaygoodlife.kr";
    const params = new URLSearchParams();
    if (source) params.set("utm_source", source);
    if (medium) params.set("utm_medium", medium);
    if (campaign) params.set("utm_campaign", campaign);
    const qs = params.toString();
    return `${origin}/p/${slug}${qs ? `?${qs}` : ""}`;
  };

  const handleCopy = (fullUrl: string, slug: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(fullUrl);
      setCopiedSlug(slug);
      toast.success(PROMO_LINK_TEXTS.copied);
      setTimeout(() => setCopiedSlug(null), 2000);
    }
  };

  const formatDate = (dateVal: any) => {
    if (!dateVal) return "-";
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "-";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  if (isLoading) {
    return <div className={`py-6 text-center text-xs text-[var(--admin-text-muted)] ${className}`}>{PROMO_LINK_TEXTS.saving}</div>;
  }

  if (links.length === 0) {
    return <div className={`py-6 text-center text-xs text-[var(--admin-text-muted)] ${className}`}>{PROMO_LINK_TEXTS.listEmpty}</div>;
  }

  return (
    <div className={`overflow-x-auto rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] ${className}`}>
      {links.length >= 100 && (
        <div className="border-b border-[var(--admin-card-border)] px-3 py-1.5 text-right text-[11px] text-[var(--admin-text-muted)]">
          {PROMO_LINK_TEXTS.recentLimitNotice}
        </div>
      )}
      <table className="w-full text-left text-xs" aria-label={PROMO_LINK_TEXTS.tableAriaLabel}>
        <thead className="border-b border-[var(--admin-card-border)] bg-[var(--admin-card-inner)] text-[11px] font-semibold text-[var(--admin-text-muted)]">
          <tr>
            <th className="py-2.5 px-3">{PROMO_LINK_TEXTS.colName}</th>
            <th className="py-2.5 px-3">{PROMO_LINK_TEXTS.colUtm}</th>
            <th className="py-2.5 px-3">{PROMO_LINK_TEXTS.colCreator}</th>
            <th className="py-2.5 px-3">{PROMO_LINK_TEXTS.colCreatedAt}</th>
            <th className="py-2.5 px-3 text-right">{PROMO_LINK_TEXTS.colCount}</th>
            <th className="py-2.5 px-3 text-center">{PROMO_LINK_TEXTS.colActions}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--admin-card-border)] text-[var(--admin-text-main)]">
          {visibleLinks.map((link) => {
            const fullUrl = getFullUrl(link.slug, link.utmSource, link.utmMedium, link.utmCampaign);
            const isCopied = copiedSlug === link.slug;
            const countVal =
              countsMap[link.slug] !== undefined
                ? countsMap[link.slug]
                : (link as any).consultationCount;
            const countText =
              countVal === null
                ? "—"
                : `${countVal ?? 0} ${PROMO_LINK_TEXTS.countSuffix}`;
            return (
              <tr key={link.slug} className="hover:bg-[var(--admin-hover-bg)] transition">
                <td className="py-2.5 px-3 font-medium">
                  <div className="flex items-center gap-1.5">
                    <span>{link.name}</span>
                    <span className="font-mono text-[11px] text-[var(--admin-text-muted)]">({link.slug})</span>
                  </div>
                </td>
                <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--admin-text-muted)]">
                  {link.utmSource || "-"} / {link.utmMedium || "-"} / {link.utmCampaign || "-"}
                </td>
                <td className="py-2.5 px-3 text-[var(--admin-text-muted)]">{link.createdByName || "-"}</td>
                <td className="py-2.5 px-3 text-[var(--admin-text-muted)]">{formatDate(link.createdAt)}</td>
                <td className="py-2.5 px-3 text-right font-bold text-[var(--admin-accent-text)]">
                  {countText}
                </td>
                <td className="py-2.5 px-3 text-center">
                  <button
                    type="button"
                    onClick={() => handleCopy(fullUrl, link.slug)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2 py-1 text-[11px] font-semibold text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)] transition"
                    title={PROMO_LINK_TEXTS.copyUrl}
                  >
                    {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{isCopied ? PROMO_LINK_TEXTS.copied : PROMO_LINK_TEXTS.copyUrl}</span>
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[var(--admin-card-border)] px-3 py-2 text-xs text-[var(--admin-text-muted)]">
          <span>
            {currentPage} / {totalPages}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2 py-1 text-[11px] disabled:opacity-40"
            >
              {PROMO_LINK_TEXTS.prevPage}
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2 py-1 text-[11px] disabled:opacity-40"
            >
              {PROMO_LINK_TEXTS.nextPage}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PromoLinkList;
