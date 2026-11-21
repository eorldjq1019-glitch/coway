import {
  type MenuId,
  type FieldStaffMenuRole,
} from "@shared/roleMenuPerms";

export interface MenuMeta {
  id: MenuId;
  groupKey: string;
  labelKey: string;
}

export const ROLE_LABEL_KEYS: Record<FieldStaffMenuRole, string> = {
  agent: "roleMenuPerms.roles.agent",
  manager: "roleMenuPerms.roles.manager",
  branch_manager: "roleMenuPerms.roles.branch_manager",
};

export const MENU_META_LIST: MenuMeta[] = [
  { id: "dashboard", groupKey: "roleMenuPerms.groups.today", labelKey: "roleMenuPerms.menus.dashboard" },
  { id: "inbox", groupKey: "roleMenuPerms.groups.today", labelKey: "roleMenuPerms.menus.inbox" },
  { id: "customers", groupKey: "roleMenuPerms.groups.today", labelKey: "roleMenuPerms.menus.customers" },
  { id: "insights", groupKey: "roleMenuPerms.groups.today", labelKey: "roleMenuPerms.menus.insights" },

  { id: "storeSite", groupKey: "roleMenuPerms.groups.showroom", labelKey: "roleMenuPerms.menus.storeSite" },
  { id: "products", groupKey: "roleMenuPerms.groups.showroom", labelKey: "roleMenuPerms.menus.products" },
  { id: "growth", groupKey: "roleMenuPerms.groups.showroom", labelKey: "roleMenuPerms.menus.growth" },

  { id: "partnerLeads", groupKey: "roleMenuPerms.groups.partners", labelKey: "roleMenuPerms.menus.partnerLeads" },
  { id: "partnerReferrals", groupKey: "roleMenuPerms.groups.partners", labelKey: "roleMenuPerms.menus.partnerReferrals" },
  { id: "partnerHub", groupKey: "roleMenuPerms.groups.partners", labelKey: "roleMenuPerms.menus.partnerHub" },
  { id: "partnerDashboard", groupKey: "roleMenuPerms.groups.partners", labelKey: "roleMenuPerms.menus.partnerDashboard" },

  { id: "overview", groupKey: "roleMenuPerms.groups.operations", labelKey: "roleMenuPerms.menus.overview" },
  { id: "branches", groupKey: "roleMenuPerms.groups.operations", labelKey: "roleMenuPerms.menus.branches" },
  { id: "approvals", groupKey: "roleMenuPerms.groups.operations", labelKey: "roleMenuPerms.menus.approvals" },
  { id: "system", groupKey: "roleMenuPerms.groups.operations", labelKey: "roleMenuPerms.menus.system" },
  { id: "pricingRules", groupKey: "roleMenuPerms.groups.operations", labelKey: "roleMenuPerms.menus.pricingRules" },
  { id: "legal", groupKey: "roleMenuPerms.groups.operations", labelKey: "roleMenuPerms.menus.legal" },
  { id: "marketingConsents", groupKey: "roleMenuPerms.groups.operations", labelKey: "roleMenuPerms.menus.marketingConsents" },
  { id: "auditLogs", groupKey: "roleMenuPerms.groups.operations", labelKey: "roleMenuPerms.menus.auditLogs" },
];
