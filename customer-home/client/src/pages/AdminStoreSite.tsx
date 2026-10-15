import React, { useState } from "react";
import AdminShell from "./AdminShell";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { CategoryManagerTab } from "@/components/admin/store-site/CategoryManagerTab";
import { BannerManagerTab } from "@/components/admin/store-site/BannerManagerTab";
import { ReviewManagerTab } from "@/components/admin/store-site/ReviewManagerTab";

export function AdminStoreSiteContent() {
  const [activeTab, setActiveTab] = useState<"categories" | "banners" | "reviews">("categories");

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-1 border-b pb-4 border-[var(--admin-card-border)]">
        <h1 className="text-xl font-bold tracking-tight text-[var(--admin-text-main)]">
          {STORE_SITE_TEXT.pageHeading}
        </h1>
        <p className="text-xs text-[var(--admin-text-muted)]">
          {STORE_SITE_TEXT.pageSubheading}
        </p>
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
