import { useMemo, useState } from "react";
import { RefreshCw, Search, SlidersHorizontal, UserRoundCheck, X, Layers, Clock, CheckCircle2, Ban } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { ROLE_RANK } from "@shared/roles";
import { useLeadInbox } from "@/hooks/useLeadInbox";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";
import { filterLeads, statuses, priorities, sortByAppliedDesc } from "@/components/admin/partner-leads/leadFilterUtils";
import { PartnerLeadRow, type PartnerLeadItem } from "@/components/admin/partner-leads/PartnerLeadRow";
import { PartnerLeadDetailPanel } from "@/components/admin/partner-leads/PartnerLeadDetailPanel";
import { PartnerTokenIssuer } from "@/components/admin/PartnerTokenIssuer";
import { ApplicantKanban, type KanbanApplicant } from "@/components/admin/ApplicantKanban";
import { PartnerReviewPanel } from "@/components/admin/PartnerReviewPanel";
import { ComplianceFlags } from "@/components/admin/ComplianceFlags";
import { AdminInboxExportButton } from "@/components/admin/AdminInboxExportButton";
import { PARTNER_LEADS_TEXT } from "@/lib/partnerLeadsText";
import "./AdminPartnerLeads.css";

function PartnerLeadsContent() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const leadInbox = useLeadInbox({ source: "partner" });
  const staff = trpc.partnerAdmin.staffUsers.useQuery();
  const utils = trpc.useUtils();
  const detail = trpc.partnerAdmin.leadDetail.useQuery({ id: selectedId ?? "" }, { enabled: Boolean(selectedId) });

  const refresh = () => Promise.all([
    leadInbox.refetch(),
    selectedId ? utils.partnerAdmin.leadDetail.invalidate({ id: selectedId }) : Promise.resolve(),
  ]);

  const update = trpc.partnerAdmin.updateLead.useMutation({ onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const addNote = trpc.partnerAdmin.addLeadNote.useMutation({
    onSuccess: () => { setNote(""); refresh(); toast.success("상담 메모가 저장되었습니다."); },
    onError: (e) => toast.error(e.message),
  });

  const approvePartner = trpc.partnerAdmin.approvePartner.useMutation({
    onSuccess: (data) => { refresh(); toast.success(`추천인 코드 [${data.referralCode || data.code}] 발급 완료`); },
    onError: (e) => toast.error(e.message),
  });

  const rejectPartner = trpc.partnerAdmin.rejectPartner.useMutation({
    onSuccess: () => { refresh(); toast.info("세컨드잡 신청을 거절했습니다."); },
    onError: (e) => toast.error(e.message),
  });

  const partnerCode = (detail.data as any)?.lead?.issuedReferralCode || (detail.data as any)?.lead?.referralCode || (detail.data as any)?.referralCode;
  const items = sortByAppliedDesc((leadInbox.leads ?? []) as unknown as PartnerLeadItem[]);
  const counts = useMemo(() => ({
    all: items.length, new: items.filter((i) => i.status === "new").length,
    approved: items.filter((i) => i.partnerApprovalStatus === "approved").length, rejected: items.filter((i) => i.partnerApprovalStatus === "rejected").length,
  }), [items]);

  const filtered = useMemo(() => filterLeads(items, query, statusFilter, priorityFilter), [items, query, statusFilter, priorityFilter]);

  const kanbanApplicants = useMemo<KanbanApplicant[]>(() => items.map((i) => ({
    id: i.id,
    name: i.name || "지원자",
    phone: i.phone || "",
    stage: i.partnerApprovalStatus === "approved" ? "contracted" : i.status === "qualified" || i.status === "contacted" ? "interview" : "applied",
    appliedAt: i.createdAt ? fmtKst(i.createdAt, { month: "2-digit", day: "2-digit" }) : "",
  })), [items]);

  const me = trpc.admin.me.useQuery();
  const userRole = me.data?.role ?? "agent";
  const isManagerOrAbove = (ROLE_RANK[userRole] ?? 0) >= (ROLE_RANK.manager ?? 2);

  return (
    <div className="partner-screen">
      <div className="partner-heading">
        <div>
          <h1>세컨드잡 지원자 관리</h1>
          <span>지점 세컨드잡 지원서를 검토하고 추천인 코드를 발급하여 활동을 승인합니다.</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <AdminInboxExportButton source="partner" />
          <button className="partner-refresh" onClick={refresh} aria-label="새로고침"><RefreshCw size={15} /> 새로고침</button>
        </div>
      </div>

      {isManagerOrAbove && <div style={{ marginBottom: "16px" }}><ComplianceFlags /></div>}
      <div style={{ marginBottom: "16px" }}><ApplicantKanban applicants={kanbanApplicants} /></div>

      {/* 상태별 원클릭 탭 바 */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px", overflowX: "auto" }}>
        <button type="button" className={`product-category-tab ${statusFilter === "all" ? "is-active" : ""}`} onClick={() => setStatusFilter("all")}>
          <Layers size={14} /> 전체 ({counts.all})
        </button>
        <button type="button" className={`product-category-tab ${statusFilter === "new" ? "is-active" : ""}`} onClick={() => setStatusFilter("new")}>
          <Clock size={14} /> 신규 대기 ({counts.new})
        </button>
        <button type="button" className={`product-category-tab ${statusFilter === "approved" ? "is-active" : ""}`} onClick={() => setStatusFilter("approved")}>
          <CheckCircle2 size={14} /> 승인 완료 ({counts.approved})
        </button>
        <button type="button" className={`product-category-tab ${statusFilter === "rejected" ? "is-active" : ""}`} onClick={() => setStatusFilter("rejected")}>
          <Ban size={14} /> 거절됨 ({counts.rejected})
        </button>
      </div>

      <div className="partner-toolbar">
        <div className="partner-search-box">
          <Search size={15} />
          <input type="text" placeholder="이름, 연락처, 희망지역, 유입경로 실시간 검색..." value={query} onChange={(e) => setQuery(e.target.value)} />
          {query && <button onClick={() => setQuery("")}><X size={13} /></button>}
        </div>
      </div>

      <div className="partner-split-layout">
        <div className="partner-lead-list">
          {filtered.map((lead) => (
            <div key={lead.id} className="partner-lead-card">
              <PartnerLeadRow
                lead={lead}
                isSelected={selectedId === lead.id}
                onSelect={(id) => setSelectedId(id)}
                onStatusChange={(id, status) => update.mutate({ id, status: status as any })}
              />
              {lead.partnerApprovalStatus === "approved" && (
                <div style={{ padding: "0 12px 8px", display: "flex", alignItems: "center", gap: "6px", fontSize: "11px" }}>
                  {(lead as any).portalLinkSentAt ? (
                    <span style={{ background: "var(--admin-success-soft)", color: "var(--admin-success-text)", border: "1px solid var(--admin-success-soft)", padding: "1px 6px", borderRadius: "4px", fontWeight: 600 }}>
                      포털 링크 발송 완료
                    </span>
                  ) : (
                    <span style={{ background: "var(--admin-warning-soft)", color: "var(--admin-warning-text)", border: "1px solid var(--admin-warning-soft)", padding: "1px 6px", borderRadius: "4px", fontWeight: 600 }}>
                      ⚠️ 포털 링크 미발송 (안내 문자 필요)
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
          {leadInbox.isLoading && <div className="partner-empty-state"><p>{PARTNER_LEADS_TEXT.loading}</p></div>}
          {leadInbox.isError && <div className="partner-empty-state"><p>{PARTNER_LEADS_TEXT.loadError}</p><button className="partner-refresh" onClick={refresh}>새로고침</button></div>}
          {!leadInbox.isLoading && !leadInbox.isError && !filtered.length && <div className="partner-empty-state"><p>조건과 일치하는 세컨드잡 지원자가 없습니다.</p></div>}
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
          onUpdateLead={(params) => update.mutate(params)}
          onApprovePartner={(id) => {
            if (approvePartner.isPending || !isManagerOrAbove) return;
            if (window.confirm("세컨드잡 신청을 승인하고 추천인 코드를 발급하시겠습니까?")) {
              approvePartner.mutate({ consultationId: id });
            }
          }}
          isApproving={approvePartner.isPending}
          onRejectPartner={(id) => {
            if (rejectPartner.isPending || !isManagerOrAbove) return;
            if (window.confirm("세컨드잡 신청을 정말 거절하시겠습니까?")) {
              rejectPartner.mutate({ consultationId: id });
            }
          }}
          isRejecting={rejectPartner.isPending}
          onCreateSurvey={() => {}}
          isCreatingSurvey={false}
          isManagerOrAbove={isManagerOrAbove}
        />
        {selectedId && isManagerOrAbove && (
          <div style={{ marginTop: "12px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <PartnerReviewPanel
              partnerId={selectedId}
              partnerName={(detail.data as any)?.lead?.name}
              onReviewed={refresh}
            />
            {!partnerCode ? <p>{PARTNER_LEADS_TEXT.noCode}</p> : (
              <PartnerTokenIssuer
                partnerId={selectedId} consultationId={selectedId} code={partnerCode}
                initialPortalLinkSentAt={(detail.data as any)?.lead?.portalLinkSentAt} onSentChanged={refresh}
                branchId={(detail.data as any)?.lead?.branchId || (detail.data as any)?.branchId || "main"}
                partnerName={(detail.data as any)?.lead?.name || (detail.data as any)?.name}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminPartnerLeads() {
  return <AdminShell eyebrow="PARTNERS" title="세컨드잡 리드"><PartnerLeadsContent /></AdminShell>;
}
