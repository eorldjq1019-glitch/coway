import React, { useState } from "react";
import AdminShell from "./AdminShell";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { CategoryManagerTab } from "@/components/admin/store-site/CategoryManagerTab";
import { BannerManagerTab } from "@/components/admin/store-site/BannerManagerTab";
import { ReviewManagerTab } from "@/components/admin/store-site/ReviewManagerTab";
import { trpc } from "@/lib/trpc";
import { ROLE_RANK, normalizeRole } from "@shared/roles";
import { Link } from "wouter";
import { adminPath } from "@/lib/adminPath";
import { Edit3 } from "lucide-react";

export function AdminStoreSiteContent() {
  const [activeTab, setActiveTab] = useState<"categories" | "banners" | "reviews">("categories");
  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false });
  const userRole = normalizeRole(meQuery.data?.role);
  const isPresidentOrAbove = (ROLE_RANK[userRole] ?? 0) >= (ROLE_RANK.president ?? 4);

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4 border-[var(--admin-card-border)]">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold tracking-tight text-[var(--admin-text-main)]">
            {STORE_SITE_TEXT.pageHeading}
          </h1>
          <p className="text-xs text-[var(--admin-text-muted)]">
            {STORE_SITE_TEXT.pageSubheading}
          </p>
        </div>
        {isPresidentOrAbove && (
          <Link
            href={adminPath("/store-site/home-editor")}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-[var(--admin-card-border)] bg-[var(--admin-card-bg)] text-[var(--admin-text-main)] hover:bg-[var(--admin-bg)] transition-colors self-start sm:self-auto"
          >
            <Edit3 className="w-3.5 h-3.5 text-[var(--admin-text-main)]" />
            <span>{STORE_SITE_TEXT.homeEditorBtn}</span>
          </Link>
        )}
      </div>

      <div className="flex border-b border-[var(--admin-card-border)] gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("categories")}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "categories"
              ? "border-[var(--admin-accent,#0284c7)] text-[var(--admin-text-main)]"
              : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
          }`}
        >
          {STORE_SITE_TEXT.tabCategories}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("banners")}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "banners"
              ? "border-[var(--admin-accent,#0284c7)] text-[var(--admin-text-main)]"
              : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
          }`}
        >
          {STORE_SITE_TEXT.tabBanners}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("reviews")}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "reviews"
              ? "border-[var(--admin-accent,#0284c7)] text-[var(--admin-text-main)]"
              : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
          }`}
        >
          {STORE_SITE_TEXT.tabReviews}
        </button>
      </div>

      <div>
        {activeTab === "categories" && <CategoryManagerTab />}
        {activeTab === "banners" && <BannerManagerTab />}
        {activeTab === "reviews" && <ReviewManagerTab />}
      </div>
    </div>
  );
}

export default function AdminStoreSite() {
  return (
    <AdminShell title={STORE_SITE_TEXT.pageHeading}>
      <AdminStoreSiteContent />
    </AdminShell>
  );
}
