import React, { useState, useMemo, useEffect } from "react";
import { X, UserPlus, AlertTriangle, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { formatWon } from "@/lib/formatMoney";
import { formatPhoneInput } from "@/lib/phone";
import { canPickLeadBranch, canPickReferralPartner } from "@/lib/adminUiPerms";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { toast } from "sonner";
import { AdminPartnerPicker, type PickedPartner } from "./AdminPartnerPicker";
import { useRequestKey } from "@/hooks/useRequestKey";
import "./AdminManualLeadModal.css";

interface Props {
  open: boolean;
  onClose: () => void;
  onRegistered?: (newConsultationId: string) => void;
}

export function AdminManualLeadModal({ open, onClose, onRegistered }: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState<"phone_inbound" | "referral_personal" | "ad_inquiry" | "other">("phone_inbound");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedAssignee, setSelectedAssignee] = useState("");
  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [branchLoaded, setBranchLoaded] = useState(false);
  const [note, setNote] = useState("");
  const [openDrawerAfter, setOpenDrawerAfter] = useState(true);
  const [partner, setPartner] = useState<PickedPartner | null>(null);

  const utils = trpc.useUtils();
  const { keyFor, reset: resetKey } = useRequestKey();
  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false });
  const canPick = canPickLeadBranch(meQuery.data?.role);
  const canPickPartner = canPickReferralPartner(meQuery.data?.role);
  const orgUnitsQuery = trpc.adminOps.organizationUnits.useQuery(undefined, { enabled: canPick, retry: false });
  const productsQuery = trpc.products.adminList.useQuery(undefined, { retry: false });
  const usersQuery = trpc.admin.listAssignees.useQuery(undefined, { retry: false });

  const [debouncedPhone, setDebouncedPhone] = useState("");
  const cleanPhone = phone.replace(/[^0-9]/g, "");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedPhone(cleanPhone), 300);
    return () => clearTimeout(timer);
  }, [cleanPhone]);

  const findByPhoneQuery = trpc.adminOps?.findByPhone?.useQuery
    ? trpc.adminOps.findByPhone.useQuery(
        { phone: debouncedPhone },
        { enabled: debouncedPhone.length >= 10 && debouncedPhone.length <= 11 }
      )
    : { data: null };
  const duplicateLead = findByPhoneQuery.data;

  const branches = useMemo(() => {
    return (orgUnitsQuery.data ?? []).filter((u: any) => u.active === 1 && u.unitType === "branch");
  }, [orgUnitsQuery.data]);

  useEffect(() => {
    if (!canPick || orgUnitsQuery.isLoading || branchLoaded) return;
    try {
      const saved = localStorage.getItem("coway.manualLead.branchId");
      if (saved && branches.some((b: any) => b.id === saved)) setSelectedBranchId(saved);
      else setSelectedBranchId("");
    } catch {}
    setBranchLoaded(true);
  }, [canPick, orgUnitsQuery.isLoading, branches, branchLoaded]);

  const handleBranchChange = (newBranch: string) => {
    setSelectedBranchId(newBranch);
    try { localStorage.setItem("coway.manualLead.branchId", newBranch); } catch {}
    if (newBranch && selectedAssignee) {
      const valid = (usersQuery.data ?? []).some((a: any) => (a.openId || a.id) === selectedAssignee && a.branchId === newBranch);
      if (!valid) setSelectedAssignee("");
    }
  };

  const createMutation = trpc.adminOps.createManualConsultation.useMutation({
    onSuccess: (res) => {
      toast.success("신규 고객이 성공적으로 등록되었습니다.");
      utils.adminOps.consultationRequests.invalidate();
      utils.attendance.todayStatus.invalidate();
      utils.attendance.listAgentsWithStatus.invalidate();
      resetKey();
      onClose();
      if (openDrawerAfter && onRegistered && res.id) onRegistered(res.id);
      setName(""); setPhone(""); setNote(""); setPartner(null);
    },
    onError: (err) => toast.error(err.message || "고객 등록에 실패했습니다."),
  });

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !createMutation.isPending) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose, createMutation.isPending]);

  if (!open) return null;

  const products = productsQuery.data ?? [];
  const activeAgents = (usersQuery.data ?? []).filter((u) => u.role === "agent" || u.role === "manager");
  const filteredAgents = canPick && selectedBranchId ? activeAgents.filter((a: any) => a.branchId === selectedBranchId) : activeAgents;
  const selectedProduct = products.find((p) => p.id === selectedProductId);
  const targetAgent = filteredAgents.find((a) => (a.openId || a.id) === selectedAssignee);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { toast.error("고객명을 입력해 주세요."); return; }
    if (!phone.trim() || phone.length < 9) { toast.error("올바른 연락처를 입력해 주세요."); return; }

    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      inboundChannel: channel,
      productId: selectedProduct?.id,
      productName: selectedProduct?.name || "전화 상담 인입",
      monthlyFee: selectedProduct?.monthlyFee || 0,
      initialNote: note.trim(),
      assigneeId: targetAgent ? (targetAgent.openId || targetAgent.id) : undefined,
      assigneeName: targetAgent?.name || undefined,
      referralCode: canPickPartner ? partner?.code : undefined,
      ...(canPick ? { branchId: selectedBranchId || null } : {}),
    };
    createMutation.mutate({ ...payload, requestId: keyFor(JSON.stringify(payload)) });
  };

  return (
    <div className="admin-manual-lead-overlay" onClick={onClose}>
      <div className="admin-manual-lead-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-manual-lead-header">
          <div><h3 style={{ fontSize: "15px", fontWeight: 800, color: "var(--admin-text-main)", display: "flex", alignItems: "center", gap: "6px" }}><UserPlus size={16} color="var(--admin-accent-text)" /> 신규 고객 등록</h3></div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="닫기"><X size={16} /></Button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="admin-manual-lead-body">
            <div className="admin-form-row">
              <div className="admin-form-group"><label>고객명 *</label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" autoFocus /></div>
              <div className="admin-form-group"><label>연락처 *</label><Input value={phone} onChange={(e) => setPhone(formatPhoneInput(e.target.value))} placeholder="010-0000-0000" /></div>
            </div>
            {duplicateLead && (
              <div style={{ background: "var(--admin-warning-soft)", border: "1px solid #fde68a", padding: "8px 12px", borderRadius: "6px", display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "var(--admin-warning-text)" }}>
                <AlertTriangle size={15} color="var(--admin-warning)" />
                {duplicateLead.name ? (
                  <span><strong>이미 등록된 고객입니다</strong> ({duplicateLead.name} / 담당: {duplicateLead.assigneeName || "미배정"} / {duplicateLead.leadStage})</span>
                ) : (
                  <span><strong>타 지점에 이미 등록된 고객입니다</strong></span>
                )}
              </div>
            )}
            <div className="admin-form-row">
              <div className="admin-form-group"><label>유입 경로</label>
                <select className="admin-form-select" value={channel} onChange={(e) => setChannel(e.target.value as any)}>
                  <option value="phone_inbound">전화 상담 인입</option><option value="referral_personal">지인 / 소개</option><option value="ad_inquiry">온라인 광고 문의</option><option value="other">기타</option>
                </select>
              </div>
              <div className="admin-form-group"><label>관심 제품군</label>
                <select className="admin-form-select" value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)}>
                  <option value="">관심 제품 선택 (선택 안 함)</option>
                  {products.map((p) => (<option key={p.id} value={p.id}>{p.name} ({formatWon(p.monthlyFee)})</option>))}
                </select>
              </div>
            </div>
            {canPick && (
              <div className="admin-form-group">
                <label>{ADMIN_STATE_TEXT.branchLabel}</label>
                <select className="admin-form-select" value={selectedBranchId} onChange={(e) => handleBranchChange(e.target.value)}>
                  <option value="">{ADMIN_STATE_TEXT.branchHq}</option>
                  {branches.map((b: any) => (<option key={b.id} value={b.id}>{b.name}</option>))}
                </select>
              </div>
            )}
            <div className="admin-form-group"><label>담당 상담원 지정</label>
              <select className="admin-form-select" value={selectedAssignee} onChange={(e) => setSelectedAssignee(e.target.value)}>
                <option value="">본인 / 자동 배정</option>
                {filteredAgents.map((a) => (<option key={a.openId || a.id} value={a.openId || a.id}>{a.name} ({a.role})</option>))}
              </select>
            </div>
            {canPickPartner && <AdminPartnerPicker value={partner} onChange={setPartner} />}
            <div className="admin-form-group"><label>초기 통화 상담 메모</label><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="통화 내용, 설치 희망 장소 및 고객 요청사항..." /></div>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "var(--admin-text-main)", cursor: "pointer" }}>
              <input type="checkbox" checked={openDrawerAfter} onChange={(e) => setOpenDrawerAfter(e.target.checked)} />등록 완료 후 바로 상세 관리 드로어 열기
            </label>
          </div>
          <div className="admin-manual-lead-footer">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>취소</Button>
            <Button type="submit" size="sm" disabled={createMutation.isPending}><CheckCircle size={13} className="mr-1" /> 신규 고객 등록 완료</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
