import React, { useState, useContext, useMemo, useEffect } from "react";
import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeRole } from "@shared/roles";
import { isNavVisible, NAV_FLAG_MAP } from "@shared/adminNavFlags";
import { MENU_FLAG_KEYS } from "@shared/adminMenuFlags";
import { FlagContext } from "@/contexts/FlagContext";
import { ADMIN_BASE, adminPath } from "@/lib/adminPath";
import {
  ROLE_RANK,
  type NavItem,
  type NavGroup,
  matchesNavSearch,
  NAV_GROUPS,
} from "@/lib/adminNavGroups";
import { AdminNavSearchNotice } from "./AdminNavSearchNotice";
import "./AdminNavAccordion.css";

export { ROLE_RANK, type NavItem, type NavGroup, matchesNavSearch, NAV_GROUPS };

const PARTNER_SUBPATHS = new Set([
  "/partner-content",
  "/partner-campaigns",
  "/partner-messages",
  "/partner-analytics",
  "/partner-frontend",
  "/partner-settings",
]);

export function activeHrefOf(path: string): string {
  const clean = (path || "").split("?")[0].split("#")[0].replace(/\/+$/, "");
  const rest = clean.startsWith(ADMIN_BASE) ? clean.slice(ADMIN_BASE.length) || "/" : clean;
  if (PARTNER_SUBPATHS.has(rest)) {
    return adminPath("/partner-hub");
  }
  return clean;
}

interface AdminNavAccordionProps {
  currentPath: string;
  userRole: string;
  onNavigate: (href: string) => void;
  menuGrants?: Record<string, boolean>;
}

export function AdminNavAccordion({
  currentPath,
  userRole,
  onNavigate,
  menuGrants,
}: AdminNavAccordionProps) {
  const [search, setSearch] = useState("");
  const isFlagEnabled = useContext(FlagContext);
  const flagRecord = useMemo(() => {
    const rec: Record<string, boolean> = {};
    for (const key of [...Object.values(NAV_FLAG_MAP), ...MENU_FLAG_KEYS]) {
      rec[key] = isFlagEnabled(key);
    }
    return rec;
  }, [isFlagEnabled]);
  const normalized = normalizeRole(userRole);
  const userRank = ROLE_RANK[normalized] ?? 0;

  const effectivePath = activeHrefOf(currentPath);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const g of NAV_GROUPS) {
      init[g.id] = g.id === "today" || g.items.some((i) => i.href === effectivePath);
    }
    return init;
  });

  // NAVOPEN1: 화면을 옮길 때만 그 화면이 든 그룹을 펼친다. 그 뒤 열고 닫기는 사용자가 누르는 대로 따른다
  useEffect(() => {
    const active = NAV_GROUPS.find((g) => g.items.some((i) => i.href === effectivePath));
    if (active) setOpenGroups((prev) => (prev[active.id] ? prev : { ...prev, [active.id]: true }));
  }, [effectivePath]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const hasEmail = search.includes("@");
  const isSearching = !hasEmail && search.trim().length > 0;

  const filteredGroups = NAV_GROUPS.map((group) => {
    if (group.id === "super_admin" && userRank < (ROLE_RANK.super_admin ?? 5)) {
      return { ...group, visibleItems: [] };
    }

    const visibleItems = group.items
      .filter((item) => {
        if (menuGrants && typeof menuGrants === "object") {
          if (item.menuId) {
            return menuGrants[item.menuId] === true;
          }
          return userRank >= (ROLE_RANK[item.minRole] ?? 0);
        }
        return userRank >= (ROLE_RANK[item.minRole] ?? 0);
      })
      .filter((item) => isNavVisible(item.href.slice(ADMIN_BASE.length) || "/", flagRecord ?? {}))
      .filter((item) => !isSearching || matchesNavSearch(item, search));
    return { ...group, visibleItems };
  }).filter((g) => g.visibleItems.length > 0);

  return (
    <div>
      <div className="admin-nav-search">
        <Search size={14} className="admin-nav-search-icon" />
        <input
          type="search"
          name="admin-menu-filter"
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          spellCheck={false}
          className="admin-nav-search-input"
          placeholder="메뉴 / 기능 검색..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {hasEmail && (
        <div style={{ padding: "6px 8px", fontSize: "11px", color: "var(--admin-warning-text)", background: "rgba(245, 158, 11, 0.1)", borderRadius: "4px", margin: "6px 0" }}>
          이메일 형식 감지: 메뉴 필터가 비활성화되었습니다.
        </div>
      )}

      {(hasEmail || (isSearching && filteredGroups.length === 0)) && (
        <AdminNavSearchNotice hasEmail={hasEmail} onClear={() => setSearch("")} />
      )}

      <nav className="admin-nav-accordion" aria-label="사이드바 메뉴">
        {filteredGroups.map((group) => {
          const hasActive = group.visibleItems.some((i) => i.href === effectivePath);
          const isOpen = isSearching ? true : Boolean(openGroups[group.id]);

          return (
            <div className="admin-nav-group" key={group.id}>
              <button
                type="button"
                className={cn("admin-nav-group-header", hasActive && "has-active")}
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isOpen}
              >
                <div className="admin-nav-group-title">
                  <group.icon size={14} />
                  <span>{group.title}</span>
                </div>
                {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </button>

              {isOpen && (
                <div className="admin-nav-group-items">
                  {group.visibleItems.map((item, idx) => {
                    const prevSection = idx > 0 ? group.visibleItems[idx - 1].section : undefined;
                    const showSection = !isSearching && Boolean(item.section) && item.section !== prevSection;
                    return (
                      <React.Fragment key={item.href}>
                        {showSection && (
                          <div
                            className="admin-nav-section-title"
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "var(--admin-text-muted)",
                              padding: "6px 10px 2px",
                              letterSpacing: "-0.01em",
                              userSelect: "none",
                            }}
                          >
                            {item.section}
                          </div>
                        )}
                        <button
                          type="button"
                          className={cn("admin-nav-item", effectivePath === item.href && "is-active")}
                          onClick={() => onNavigate(item.href)}
                        >
                          <item.icon size={14} className="nav-item-icon" />
                          <span className="nav-item-label">{item.label}</span>
                          {item.live && <span className="nav-live-badge">실시간</span>}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}
