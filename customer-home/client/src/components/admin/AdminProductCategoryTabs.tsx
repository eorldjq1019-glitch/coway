import type { AdminProductTab } from "@/lib/adminProductTabs";

interface Props {
  tabs: AdminProductTab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  activeSubTabId: string;
  onSelectSubTab: (subTabId: string) => void;
}

export function AdminProductCategoryTabs({
  tabs,
  activeTabId,
  onSelectTab,
  activeSubTabId,
  onSelectSubTab,
}: Props) {
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const subTabs = activeTab?.subTabs || [];
  const hasSubTabs = subTabs.length > 0;

  return (
    <div className="admin-product-category-tabs">
      <div className="admin-product-category-pills">
        {tabs.map((tab) => {
          const isActive = tab.id === (activeTab?.id ?? activeTabId);
          return (
            <button
              key={tab.id}
              type="button"
              className={`admin-category-pill ${isActive ? "is-active" : ""}`}
              onClick={() => {
                onSelectTab(tab.id);
                onSelectSubTab("");
              }}
            >
              <span>{tab.label}</span>
              <span className="pill-count">({tab.count})</span>
            </button>
          );
        })}
      </div>

      {hasSubTabs && (
        <div className="admin-product-subcategory-pills">
          <button
            type="button"
            className={`admin-subcategory-pill ${!activeSubTabId ? "is-active" : ""}`}
            onClick={() => onSelectSubTab("")}
          >
            <span>전체</span>
            <span className="pill-count">({activeTab?.count ?? 0})</span>
          </button>
          {subTabs.map((sub) => {
            const isSubActive = sub.id === activeSubTabId;
            return (
              <button
                key={sub.id}
                type="button"
                className={`admin-subcategory-pill ${isSubActive ? "is-active" : ""}`}
                onClick={() => onSelectSubTab(sub.id)}
              >
                <span>{sub.label}</span>
                <span className="pill-count">({sub.count})</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
