import { useMemo, useState } from "react";
import { ymdKst } from "../../../../../shared/kst";
import { LeadRange, inRange, countByMonthKst } from "@/lib/leadDateRange";
import {
  type LeadFilterInput,
  type PartnerStage,
  partnerStageOf,
  sortByAppliedDesc,
  sortByAppliedAsc,
} from "./leadFilterUtils";

export type PartnerPipelineTabKey = "all" | PartnerStage;

export interface PartnerStageCounts {
  all: number;
  new: number;
  interview: number;
  approved: number;
  rejected: number;
}

export interface UsePartnerLeadFiltersOptions {
  initialStage?: PartnerPipelineTabKey;
  initialQuery?: string;
  initialRange?: LeadRange;
  initialSort?: "latest" | "oldest";
}

export function usePartnerLeadFilters<T extends LeadFilterInput & { createdAt?: unknown }>(
  leads: T[],
  options?: UsePartnerLeadFiltersOptions
) {
  const [stageFilter, setStageFilter] = useState<PartnerPipelineTabKey>(
    options?.initialStage ?? "all"
  );
  const [query, setQuery] = useState(options?.initialQuery ?? "");
  const [sortOrder, setSortOrder] = useState<"latest" | "oldest">(
    options?.initialSort ?? "latest"
  );

  const [dateRange, setDateRange] = useState<LeadRange>(() => {
    if (options?.initialRange) return options.initialRange;
    const todayYmd = ymdKst(new Date());
    return {
      kind: "month",
      year: Number(todayYmd.slice(0, 4)),
      month: Number(todayYmd.slice(5, 7)),
    };
  });

  const leadCountByMonth = useMemo(() => {
    const targetYear =
      dateRange.kind === "month"
        ? dateRange.year
        : Number(ymdKst(new Date()).slice(0, 4));
    return countByMonthKst(leads, targetYear);
  }, [leads, dateRange]);

  const dateFilteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      if (!lead.createdAt) return true;
      return inRange(lead.createdAt, dateRange);
    });
  }, [leads, dateRange]);

  const counts = useMemo<PartnerStageCounts>(() => {
    let newCount = 0;
    let interviewCount = 0;
    let approvedCount = 0;
    let rejectedCount = 0;

    for (const lead of dateFilteredLeads) {
      const stage = partnerStageOf(lead);
      if (stage === "new") newCount++;
      else if (stage === "interview") interviewCount++;
      else if (stage === "approved") approvedCount++;
      else if (stage === "rejected") rejectedCount++;
    }

    return {
      all: dateFilteredLeads.length,
      new: newCount,
      interview: interviewCount,
      approved: approvedCount,
      rejected: rejectedCount,
    };
  }, [dateFilteredLeads]);

  const filteredLeads = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const result = dateFilteredLeads.filter((lead) => {
      if (stageFilter !== "all") {
        const stage = partnerStageOf(lead);
        if (stage !== stageFilter) return false;
      }

      if (normalizedQuery) {
        const searchable = [
          lead.name,
          lead.phone,
          lead.assigneeName,
          lead.referralCode,
          lead.issuedReferralCode,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!searchable.includes(normalizedQuery)) return false;
      }

      return true;
    });

    return sortOrder === "oldest"
      ? sortByAppliedAsc(result)
      : sortByAppliedDesc(result);
  }, [dateFilteredLeads, stageFilter, query, sortOrder]);

  return {
    stageFilter,
    setStageFilter,
    query,
    setQuery,
    sortOrder,
    setSortOrder,
    dateRange,
    setDateRange,
    leadCountByMonth,
    counts,
    filteredLeads,
  };
}
