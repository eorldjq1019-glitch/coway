export const SEL = {
  common: {
    heading: "h1, h2, .admin-breadcrumb strong",
    breadcrumb: ".admin-breadcrumb strong",
    logoutButton: "button:has-text('로그아웃')",
  },
  "/admin": {
    heading: "h1",
  },
  "/admin/products": {
    heading: "h1",
  },
  "/admin/scenes": {
    heading: ".admin-breadcrumb strong",
  },
  "/admin/assets": {
    heading: "h1",
  },
  "/admin/audit-logs": {
    heading: "h1",
  },
  "/admin/developer-console": {
    heading: ".admin-breadcrumb strong, h2",
  },
  "/admin/tags": {
    heading: "h1",
  },
  "/admin/approvals": {
    heading: "h1",
  },
  "/admin/branches": {
    heading: ".admin-breadcrumb strong, h2",
  },
  "/admin/operations": {
    heading: "h1",
  },
  "/admin/inbox": {
    heading: "h2, .admin-breadcrumb strong",
  },
  "/admin/customers": {
    heading: "h1",
    searchInput: "main input[type='search'], main input[type='text']",
    tableRows: "table tbody tr",
  },
  "/admin/marketing-consents": {
    heading: ".admin-breadcrumb strong",
  },
  "/admin/callcenter": {
    heading: ".admin-breadcrumb strong",
  },
  "/admin/growth": {
    heading: "h1",
  },
  "/admin/partner-leads": {
    heading: "h1",
  },
  "/admin/partner-referrals": {
    heading: "h1",
  },
  "/admin/partner-hub": {
    heading: "h1",
  },
  "/admin/partner-content": {
    heading: ".admin-breadcrumb strong, h2",
  },
  "/admin/partner-frontend": {
    heading: ".admin-breadcrumb strong",
  },
  "/admin/partner-campaigns": {
    heading: ".admin-breadcrumb strong, h2",
  },
  "/admin/partner-messages": {
    heading: "h1",
  },
  "/admin/partner-analytics": {
    heading: "h1",
  },
  "/admin/partner-settings": {
    heading: "h1",
  },
  "/admin/visitors": {
    heading: ".admin-breadcrumb strong",
  },
  "/admin/reports": {
    heading: ".admin-breadcrumb strong, h1",
  },
  "/admin/pricing-rules": {
    heading: "h1",
  },
  "/admin/legal": {
    heading: ".admin-breadcrumb strong, h2",
  },
  "/admin/system": {
    heading: "h1, .admin-breadcrumb strong",
  },
};

import path from "node:path";
import { fileURLToPath } from "node:url";

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes("--selftest")) {
    if (!SEL.common || !SEL["/admin/customers"]) {
      console.error("❌ [selectors] selftest failed");
      process.exit(1);
    }
    console.log("✅ [selectors] selftest passed");
    process.exit(0);
  }
}
