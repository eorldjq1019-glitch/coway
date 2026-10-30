import { useMemo, useState } from "react";
import { ymdKst } from "../../../../../shared/kst";
import { LeadRange, inRange, countByMonthKst } from "@/lib/leadDateRange";
import {
  type LeadFilterInput,
  type PartnerStage,
  partnerStageOf,
  isMetaLead,
  sortByAppliedDesc,
  sortByAppliedAsc,
} from "./leadFilterUtils";
import { leadAssigneeOf } from "./leadAssignee";

export type PartnerPipelineTabKey = "all" | PartnerStage;
export type PartnerSourceFilter = "all" | "meta";

export interface PartnerStageCounts {
  all: number;
  new: number;
  approved: number;
  rejected: number;
  meta?: number;
}

export interface UsePartnerLeadFiltersOptions {
  initialStage?: PartnerPipelineTabKey;
  initialSource?: PartnerSourceFilter;
  initialQuery?: string;
  initialRange?: LeadRange;
  initialSort?: "latest" | "oldest";
  initialAssignee?: string;
  initialPriority?: string;
  initialResultType?: string;
}

export function usePartnerLeadFilters<
  T extends LeadFilterInput & {
    createdAt?: unknown;
    resultType?: string | null;
    priority?: string;
    assigneeId?: string | null;
    assignedToUserId?: string | null;
    utmSource?: string | null;
  }
>(leads: T[], options?: UsePartnerLeadFiltersOptions) {
  const [stageFilter, setStageFilter] = useState<PartnerPipelineTabKey>(options?.initialStage ?? "all");
  const [sourceFilter, setSourceFilter] = useState<PartnerSourceFilter>(options?.initialSource ?? "all");
  const [query, setQuery] = useState(options?.initialQuery ?? "");
  const [sortOrder, setSortOrder] = useState<"latest" | "oldest">(options?.initialSort ?? "latest");
  const [assigneeFilter, setAssigneeFilter] = useState<string>(options?.initialAssignee ?? "all");
  const [priorityFilter, setPriorityFilter] = useState<string>(options?.initialPriority ?? "all");
  const [resultTypeFilter, setResultTypeFilter] = useState<string>(options?.initialResultType ?? "all");

  const [dateRange, setDateRange] = useState<LeadRange>(() => {
    if (options?.initialRange) return options.initialRange;
    const todayYmd = ymdKst(new Date());
    return { kind: "month", year: Number(todayYmd.slice(0, 4)), month: "ALL" };
  });

  const resetFilters = () => {
    setAssigneeFilter("all"); setPriorityFilter("all"); setResultTypeFilter("all"); setSourceFilter("all"); setQuery("");
    const todayYmd = ymdKst(new Date());
    setDateRange({ kind: "month", year: Number(todayYmd.slice(0, 4)), month: "ALL" });
  };

  const isFiltered = assigneeFilter !== "all" || priorityFilter !== "all" || resultTypeFilter !== "all" || sourceFilter !== "all" || Boolean(query.trim());

  const leadCountByMonth = useMemo(() => {
    const targetYear = dateRange.kind === "month" ? dateRange.year : Number(ymdKst(new Date()).slice(0, 4));
    return countByMonthKst(leads, targetYear);
  }, [leads, dateRange]);

  const dateFilteredLeads = useMemo(() => leads.filter((l) => !l.createdAt || inRange(l.createdAt, dateRange)), [leads, dateRange]);

  // 탭 개수 산출 기준: 날짜 + 3필터(담당자, 우선순위, 상담결과)
  const filterPassLeads = useMemo(() => {
    return dateFilteredLeads.filter((lead) => {
      if (assigneeFilter !== "all") {
        const uid = leadAssigneeOf(lead);
        if (assigneeFilter === "unassigned" ? uid : uid !== assigneeFilter) return false;
      }
      if (priorityFilter !== "all" && lead.priority !== priorityFilter) return false;
      if (resultTypeFilter !== "all") {
        const res = (lead.resultType ?? "").trim();
        if (resultTypeFilter === "unspecified" ? res : res !== resultTypeFilter) return false;
      }
      return true;
    });
  }, [dateFilteredLeads, assigneeFilter, priorityFilter, resultTypeFilter]);

  const counts = useMemo<PartnerStageCounts>(() => {
    let newCount = 0, approvedCount = 0, rejectedCount = 0, metaCount = 0;
    for (const lead of filterPassLeads) {
      const stage = partnerStageOf(lead);
      if (stage === "new") newCount++;
      else if (stage === "approved") approvedCount++;
      else if (stage === "rejected") rejectedCount++;
      if (isMetaLead(lead)) metaCount++;
    }
    return { all: filterPassLeads.length, new: newCount, approved: approvedCount, rejected: rejectedCount, meta: metaCount };
  }, [filterPassLeads]);

  const filteredLeads = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const result = filterPassLeads.filter((lead) => {
      if (stageFilter !== "all" && partnerStageOf(lead) !== stageFilter) return false;
      if (sourceFilter === "meta" && !isMetaLead(lead)) return false;
      if (normalizedQuery) {
        const s = [lead.name, lead.phone, lead.assigneeName, lead.referralCode, lead.issuedReferralCode].filter(Boolean).join(" ").toLowerCase();
        if (!s.includes(normalizedQuery)) return false;
      }
      return true;
    });
    return sortOrder === "oldest" ? sortByAppliedAsc(result) : sortByAppliedDesc(result);
  }, [filterPassLeads, stageFilter, sourceFilter, query, sortOrder]);

  return {
    stageFilter, setStageFilter, sourceFilter, setSourceFilter, query, setQuery, sortOrder, setSortOrder,
    assigneeFilter, setAssigneeFilter, priorityFilter, setPriorityFilter, resultTypeFilter, setResultTypeFilter,
    resetFilters, isFiltered, dateRange, setDateRange, leadCountByMonth, counts, filteredLeads,
  };
}
