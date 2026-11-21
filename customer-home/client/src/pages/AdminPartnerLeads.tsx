import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ROLE_RANK } from "@shared/roles";
import { useLeadInbox } from "@/hooks/useLeadInbox";
import AdminShell from "./AdminShell";
import { PartnerLeadRow, type PartnerLeadItem } from "@/components/admin/partner-leads/PartnerLeadRow";
import { PartnerLeadDetailPanel } from "@/components/admin/partner-leads/PartnerLeadDetailPanel";
import { PartnerTokenIssuer } from "@/components/admin/PartnerTokenIssuer";
import { PartnerReviewPanel } from "@/components/admin/PartnerReviewPanel";
import { ComplianceFlags } from "@/components/admin/ComplianceFlags";
import { AdminInboxExportButton } from "@/components/admin/AdminInboxExportButton";
import { AdminLeadDateQuickBar } from "@/components/admin/AdminLeadDateQuickBar";
import { PartnerPipelineTabs } from "@/components/admin/partner-leads/PartnerPipelineTabs";
import { usePartnerLeadFilters } from "@/components/admin/partner-leads/usePartnerLeadFilters";
import {
  PartnerLeadFilterChips,
  PartnerLeadTableHeader,
  PartnerLeadLoadMore,
} from "@/components/admin/partner-leads/PartnerLeadFilterChips";
import { PARTNER_LEADS_TEXT } from "@/lib/partnerLeadsText";
import { PARTNER_LEAD_TEXTS } from "@/components/admin/partner-leads/partnerLeadTexts";
import "./AdminPartnerLeads.css";

function PartnerLeadsContent() {
  const [selectedId, setSelectedId] = useState<string | null>(() => new URLSearchParams(window.location.search).get("id") || null);
  const [note, setNote] = useState("");

  const leadInbox = useLeadInbox({ source: "partner" });
  const staff = trpc.partnerAdmin.staffUsers.useQuery();
  const utils = trpc.useUtils();
  const detail = trpc.partnerAdmin.leadDetail.useQuery({ id: selectedId ?? "" }, { enabled: Boolean(selectedId) });

  const refresh = () => Promise.all([leadInbox.refetch(), selectedId ? utils.partnerAdmin.leadDetail.invalidate({ id: selectedId }) : Promise.resolve()]);
  const update = trpc.partnerAdmin.updateLead.useMutation({ onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const addNote = trpc.partnerAdmin.addLeadNote.useMutation({
    onSuccess: () => { setNote(""); refresh(); toast.success(PARTNER_LEAD_TEXTS.toastMemoSaved); },
    onError: (e) => toast.error(e.message),
  });
  const approvePartner = trpc.partnerAdmin.approvePartner.useMutation({
    onSuccess: (d) => { refresh(); toast.success(`${PARTNER_LEAD_TEXTS.toastApprovedPrefix}${d.referralCode || d.code}${PARTNER_LEAD_TEXTS.toastApprovedSuffix}`); },
    onError: (e) => toast.error(e.message),
  });
  const rejectPartner = trpc.partnerAdmin.rejectPartner.useMutation({
    onSuccess: () => { refresh(); toast.info(PARTNER_LEAD_TEXTS.toastRejected); },
    onError: (e) => toast.error(e.message),
  });

  const rawLeads = (leadInbox.leads ?? []) as unknown as PartnerLeadItem[];
  const filters = usePartnerLeadFilters(rawLeads);

  const me = trpc.admin.me.useQuery();
  const userRole = me.data?.role ?? "agent";
  const isManagerOrAbove = (ROLE_RANK[userRole] ?? 0) >= (ROLE_RANK.manager ?? 2);

  const detailLead = (detail.data as any)?.lead;
  const partnerCode = detailLead?.issuedReferralCode || detailLead?.referralCode || (detail.data as any)?.referralCode;

  return (
    <div className="partner-screen">
      <div className="partner-heading">
        <div>
          <h1>{PARTNER_LEAD_TEXTS.title}</h1>
          <span>{PARTNER_LEAD_TEXTS.subtitle}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <AdminInboxExportButton source="partner" />
          <button type="button" className="partner-refresh" onClick={refresh} aria-label={PARTNER_LEAD_TEXTS.refreshBtn}>
            <RefreshCw size={15} /> {PARTNER_LEAD_TEXTS.refreshBtn}
          </button>
        </div>
      </div>

      {isManagerOrAbove && <div style={{ marginBottom: "16px" }}><ComplianceFlags /></div>}

      <AdminLeadDateQuickBar
        range={filters.dateRange}
        onRangeChange={filters.setDateRange}
        leadCountByMonth={filters.leadCountByMonth}
      />
      <PartnerPipelineTabs
        activeTab={filters.stageFilter}
        onTabChange={filters.setStageFilter}
        counts={filters.counts}
        hasMore={Boolean(leadInbox.hasMore)}
      />

      <PartnerLeadFilterChips
        staffList={staff.data ?? []}
        assigneeFilter={filters.assigneeFilter}
        onAssigneeChange={filters.setAssigneeFilter}
        priorityFilter={filters.priorityFilter}
        onPriorityChange={filters.setPriorityFilter}
        resultTypeFilter={filters.resultTypeFilter}
        onResultTypeChange={filters.setResultTypeFilter}
        query={filters.query}
        onQueryChange={filters.setQuery}
        sortOrder={filters.sortOrder}
        onSortOrderChange={filters.setSortOrder}
        onReset={filters.resetFilters}
        isFiltered={filters.isFiltered} sourceFilter={filters.sourceFilter} onSourceFilterChange={filters.setSourceFilter} metaCount={filters.counts.meta ?? 0}
      />

      <div className="partner-split-layout">
        <div className="partner-lead-list">
          <PartnerLeadTableHeader />
          {filters.filteredLeads.map((lead) => (
            <div key={lead.id} className="partner-lead-card">
              <PartnerLeadRow
                lead={lead}
                isSelected={selectedId === lead.id}
                onSelect={setSelectedId}
                onStatusChange={(id, status) => update.mutate({ id, status: status as any })}
                staffList={staff.data ?? []}
              />
              {lead.partnerApprovalStatus === "approved" && (
                <div className="partner-link-badge-row">
                  {(lead as any).portalLinkSentAt ? (
                    <span className="partner-link-sent">{PARTNER_LEAD_TEXTS.portalLinkSent}</span>
                  ) : (
                    <span className="partner-link-unsent">{PARTNER_LEAD_TEXTS.portalLinkNotSent}</span>
                  )}
                </div>
              )}
            </div>
          ))}

          <PartnerLeadLoadMore
            hasMore={Boolean(leadInbox.hasMore)}
            isLoadingMore={Boolean(leadInbox.isLoadingMore)}
            onLoadMore={() => leadInbox.loadMore?.()}
          />

          {leadInbox.isLoading && <div className="partner-empty-state"><p>{PARTNER_LEADS_TEXT.loading}</p></div>}
          {leadInbox.isError && (
            <div className="partner-empty-state">
              <p>{PARTNER_LEADS_TEXT.loadError}</p>
              <button type="button" className="partner-refresh" onClick={refresh}>{PARTNER_LEAD_TEXTS.refreshBtn}</button>
            </div>
          )}
          {!leadInbox.isLoading && !leadInbox.isError && !filters.filteredLeads.length && (
            <div className="partner-empty-state"><p>{PARTNER_LEAD_TEXTS.emptyFiltered}</p></div>
          )}
        </div>

        <PartnerLeadDetailPanel
          selectedId={selectedId}
          detailData={detail.data as any}
          isLoading={detail.isLoading}
          isError={detail.isError}
          onRefetch={refresh}
          staffList={staff.data ?? []}
          note={note}
          setNote={setNote}
          onAddNote={() => selectedId && addNote.mutate({ consultationId: selectedId, body: note })}
          isAddingNote={addNote.isPending}
          onUpdateLead={(p) => update.mutate(p)}
          onApprovePartner={(id) => {
            if (!approvePartner.isPending && isManagerOrAbove && window.confirm(PARTNER_LEAD_TEXTS.confirmApprove)) {
              approvePartner.mutate({ consultationId: id });
            }
          }}
          isApproving={approvePartner.isPending}
          onRejectPartner={(id) => {
            if (!rejectPartner.isPending && isManagerOrAbove && window.confirm(PARTNER_LEAD_TEXTS.confirmReject)) {
              rejectPartner.mutate({ consultationId: id });
            }
          }}
          isRejecting={rejectPartner.isPending}
          isManagerOrAbove={isManagerOrAbove}
          onClose={() => setSelectedId(null)}
        >
          {selectedId && isManagerOrAbove && (
            <div style={{ marginTop: "12px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <PartnerReviewPanel partnerId={selectedId} partnerName={detailLead?.name} onReviewed={refresh} />
              {!partnerCode ? <p>{PARTNER_LEADS_TEXT.noCode}</p> : (
                <PartnerTokenIssuer
                  partnerId={selectedId}
                  consultationId={selectedId}
                  code={partnerCode}
                  initialPortalLinkSentAt={detailLead?.portalLinkSentAt}
                  onSentChanged={refresh}
                  branchId={detailLead?.branchId || (detail.data as any)?.branchId || "main"}
                  partnerName={detailLead?.name || (detail.data as any)?.name}
                />
              )}
            </div>
          )}
        </PartnerLeadDetailPanel>
      </div>
    </div>
  );
}

export default function AdminPartnerLeads() {
  return <AdminShell eyebrow="PARTNERS" title="장팀장렌탈 지원자"><PartnerLeadsContent /></AdminShell>;
}
