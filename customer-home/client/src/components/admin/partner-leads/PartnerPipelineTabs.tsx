import React from "react";
import { Layers, Clock, CheckCircle2, Ban } from "lucide-react";
import { PARTNER_LEAD_TEXTS } from "./partnerLeadTexts";
import type {
  PartnerPipelineTabKey,
  PartnerStageCounts,
} from "./usePartnerLeadFilters";

export type { PartnerPipelineTabKey, PartnerStageCounts };

export interface PartnerPipelineTabsProps {
  activeTab: PartnerPipelineTabKey;
  onTabChange: (tab: PartnerPipelineTabKey) => void;
  counts: PartnerStageCounts;
  className?: string;
  hasMore?: boolean;
}

interface TabItem {
  key: PartnerPipelineTabKey;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
}

const TABS: TabItem[] = [
  { key: "all", label: PARTNER_LEAD_TEXTS.tabAll, icon: Layers },
  { key: "new", label: PARTNER_LEAD_TEXTS.tabNew, icon: Clock },
  { key: "approved", label: PARTNER_LEAD_TEXTS.tabApproved, icon: CheckCircle2 },
  { key: "rejected", label: PARTNER_LEAD_TEXTS.tabRejected, icon: Ban },
];

export const PartnerPipelineTabs: React.FC<PartnerPipelineTabsProps> = ({
  activeTab,
  onTabChange,
  counts,
  className = "",
  hasMore = false,
}) => {
  return (
    <div
      role="tablist"
      aria-label={PARTNER_LEAD_TEXTS.pipelineTablistAria}
      className={`partner-pipeline-tabs ${className}`.trim()}
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const count = counts[tab.key] ?? 0;
        const isActive = activeTab === tab.key;

        return (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={isActive}
            className={`partner-pipeline-tab ${isActive ? "is-active" : ""}`.trim()}
            onClick={() => onTabChange(tab.key)}
          >
            <Icon size={15} />
            <span>{tab.label}</span>
            <span className="partner-tab-count">
              {count}{hasMore ? "+" : ""}
            </span>
          </button>
        );
      })}
    </div>
  );
};
