import React, { useState, useMemo } from "react";
import { X, UserPlus, AlertTriangle, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { formatWon } from "@/lib/formatMoney";
import { toast } from "sonner";
import { AdminPartnerPicker, type PickedPartner } from "./AdminPartnerPicker";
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
  const [note, setNote] = useState("");
  const [openDrawerAfter, setOpenDrawerAfter] = useState(true);
  const [partner, setPartner] = useState<PickedPartner | null>(null);

  const utils = trpc.useUtils();
  const productsQuery = trpc.products.adminList.useQuery(undefined, { retry: false });
  const usersQuery = trpc.admin.listAssignees.useQuery(undefined, { retry: false });
  const requestsQuery = trpc.adminOps.consultationRequests.useQuery(undefined, { retry: false });

  const createMutation = trpc.adminOps.createManualConsultation.useMutation({
    onSuccess: (res) => {
      toast.success("신규 고객이 성공적으로 등록되었습니다.");
      utils.adminOps.consultationRequests.invalidate();
      utils.attendance.todayStatus.invalidate();
      utils.attendance.listAgentsWithStatus.invalidate();
      onClose();
      if (openDrawerAfter && onRegistered && res.id) {
        onRegistered(res.id);
      }
      setName("");
      setPhone("");
      setNote("");
      setPartner(null);
    },
    onError: (err) => toast.error(err.message || "고객 등록에 실패했습니다."),
  });

  // 전화번호 중복 실시간 감지
  const duplicateLead = useMemo(() => {
    const clean = phone.replace(/[^0-9]/g, "");
    if (clean.length < 8) return null;
    const all = requestsQuery.data ?? [];
    return all.find((r) => r.phone && r.phone.replace(/[^0-9]/g, "") === clean);
  }, [phone, requestsQuery.data]);

  if (!open) return null;

  const products = productsQuery.data ?? [];
  const activeAgents = (usersQuery.data ?? []).filter((u) => u.role === "agent" || u.role === "manager");
  const selectedProduct = products.find((p) => p.id === selectedProductId);
  const targetAgent = activeAgents.find((a) => (a.openId || a.id) === selectedAssignee);

  const handlePhoneChange = (val: string) => {
    const raw = val.replace(/[^0-9]/g, "");
    if (raw.length <= 3) setPhone(raw);
    else if (raw.length <= 7) setPhone(`${raw.slice(0, 3)}-${raw.slice(3)}`);
    else setPhone(`${raw.slice(0, 3)}-${raw.slice(3, 7)}-${raw.slice(7, 11)}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { toast.error("고객명을 입력해 주세요."); return; }
    if (!phone.trim() || phone.length < 9) { toast.error("올바른 연락처를 입력해 주세요."); return; }

    createMutation.mutate({
      name: name.trim(),
      phone: phone.trim(),
      inboundChannel: channel,
      productId: selectedProduct?.id,
      productName: selectedProduct?.name || "전화 상담 인입",
      monthlyFee: selectedProduct?.monthlyFee || 0,
      initialNote: note.trim(),
      assigneeId: targetAgent ? (targetAgent.openId || targetAgent.id) : undefined,
      assigneeName: targetAgent?.name || undefined,
      referralCode: partner?.code,
    });
  };

  return (
    <div className="admin-manual-lead-overlay" onClick={onClose}>
      <div className="admin-manual-lead-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-manual-lead-header">
          <div>
            <span style={{ fontSize: "10px", color: "#a25530", fontWeight: 700 }}>DIRECT INBOUND ENTRY</span>
            <h3 style={{ fontSize: "15px", fontWeight: 800, color: "#1f2937", display: "flex", alignItems: "center", gap: "6px" }}>
              <UserPlus size={16} color="#a25530" /> 신규 고객 등록
            </h3>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="닫기"><X size={16} /></Button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="admin-manual-lead-body">
            <div className="admin-form-row">
              <div className="admin-form-group">
                <label>고객명 *</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" autoFocus />
              </div>
              <div className="admin-form-group">
                <label>연락처 *</label>
                <Input value={phone} onChange={(e) => handlePhoneChange(e.target.value)} placeholder="010-0000-0000" />
              </div>
            </div>

            {duplicateLead && (
              <div style={{ background: "#fffbeb", border: "1px solid #fde68a", padding: "8px 12px", borderRadius: "6px", display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#92400e" }}>
                <AlertTriangle size={15} color="#d97706" />
                <span><strong>이미 등록된 고객입니다</strong> ({duplicateLead.name} / 담당: {duplicateLead.assigneeName || "미배정"} / {duplicateLead.leadStage})</span>
              </div>
            )}

            <div className="admin-form-row">
              <div className="admin-form-group">
                <label>유입 경로</label>
                <select className="admin-form-select" value={channel} onChange={(e) => setChannel(e.target.value as any)}>
                  <option value="phone_inbound">전화 상담 인입</option>
                  <option value="referral_personal">지인 / 소개</option>
                  <option value="ad_inquiry">온라인 광고 문의</option>
                  <option value="other">기타</option>
                </select>
              </div>
              <div className="admin-form-group">
                <label>관심 제품군</label>
                <select className="admin-form-select" value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)}>
                  <option value="">관심 제품 선택 (선택 안 함)</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({formatWon(p.monthlyFee)})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="admin-form-group">
              <label>담당 상담원 지정</label>
              <select className="admin-form-select" value={selectedAssignee} onChange={(e) => setSelectedAssignee(e.target.value)}>
                <option value="">본인 / 자동 배정</option>
                {activeAgents.map((a) => (
                  <option key={a.openId || a.id} value={a.openId || a.id}>{a.name} ({a.role})</option>
                ))}
              </select>
            </div>

            <AdminPartnerPicker value={partner} onChange={setPartner} />

            <div className="admin-form-group">
              <label>초기 통화 상담 메모</label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="통화 내용, 설치 희망 장소 및 고객 요청사항..." />
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#4b5563", cursor: "pointer" }}>
              <input type="checkbox" checked={openDrawerAfter} onChange={(e) => setOpenDrawerAfter(e.target.checked)} />
              등록 완료 후 바로 상세 관리 드로어 열기
            </label>
          </div>

          <div className="admin-manual-lead-footer">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>취소</Button>
            <Button type="submit" size="sm" disabled={createMutation.isPending}>
              <CheckCircle size={13} className="mr-1" /> 신규 고객 등록 완료
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
