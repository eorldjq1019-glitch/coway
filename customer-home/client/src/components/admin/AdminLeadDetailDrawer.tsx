import { useState } from "react";
import { X, Send, Phone, MessageSquare, Clock, ShieldCheck, Eye, EyeOff, UserCheck, FileText, Truck, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminLeadTimeline } from "@/components/admin/AdminLeadTimeline";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import "./AdminLeadDetailDrawer.css";

interface LeadDetailDrawerProps {
  consultation: {
    id: string;
    customerName: string;
    phone: string;
    region?: string | null;
    status: string;
    preferredTime?: string | null;
    assigneeId?: string | null;
    assigneeName?: string | null;
    createdAt?: string | Date;
  };
  onClose: () => void;
}

export function AdminLeadDetailDrawer({ consultation, onClose }: LeadDetailDrawerProps) {
  const [unmaskedPhone, setUnmaskedPhone] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [callResult, setCallResult] = useState<string>("completed");
  const [selectedAssignee, setSelectedAssignee] = useState(consultation.assigneeId || "");

  const utils = trpc.useUtils();
  const usersQuery = trpc.admin.listUsers.useQuery(undefined, { retry: false });

  // PIPA WORM 마스킹 해제 API 연동
  const unmaskMutation = trpc.adminOps.unmaskConsultationPhone.useMutation({
    onSuccess: (res) => {
      setUnmaskedPhone(res.phone);
      toast.success("전화번호 복호화 완료 (WORM 감사 로그 기록됨)");
    },
    onError: (err) => toast.error(err.message || "마스킹 해제 권한이 없습니다."),
  });

  const addActivity = trpc.crmActivities.add.useMutation({
    onSuccess: () => {
      setNote("");
      utils.crmActivities.list.invalidate({ consultationId: consultation.id });
      toast.success("CTI 상담 이력이 등록되었습니다.");
    },
    onError: (err) => toast.error(err.message || "이력 등록 실패."),
  });

  const updateLead = trpc.adminOps.updateConsultationRequest.useMutation({
    onSuccess: () => {
      utils.adminOps.consultationRequests.invalidate();
      toast.success("담당 상담원이 배정되었습니다.");
    },
    onError: (err) => toast.error(err.message || "배정 실패."),
  });

  const handleAssigneeChange = (assigneeOpenId: string) => {
    setSelectedAssignee(assigneeOpenId);
    const target = (usersQuery.data ?? []).find((u) => u.openId === assigneeOpenId || u.id === assigneeOpenId);
    updateLead.mutate({
      id: consultation.id,
      assigneeId: assigneeOpenId || undefined,
      assigneeName: target?.name || target?.email?.split("@")[0] || "미배정",
    });
  };

  const handleUnmaskToggle = () => {
    if (unmaskedPhone) {
      setUnmaskedPhone(null);
    } else {
      unmaskMutation.mutate({ consultationId: consultation.id, reason: "고객 상담 전화 발신" });
    }
  };

  const handleSendActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    const resultLabel = callResult === "completed" ? "상담완료" : callResult === "no_answer" ? "부재중/콜백" : callResult === "busy" ? "통화중" : "결번";
    addActivity.mutate({
      consultationId: consultation.id,
      type: "call",
      note: `[${resultLabel}] ${note.trim()}`,
      metadata: { callResult },
    });
  };

  const masked = consultation.phone ? consultation.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1-****-$2") : "연락처 없음";
  const activeAgents = (usersQuery.data ?? []).filter((u) => u.role === "agent" || u.role === "manager");

  return (
    <div className="admin-drawer-overlay" onClick={onClose}>
      <aside className="admin-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <header className="admin-drawer-header">
          <div>
            <div style={{ fontSize: "10px", color: "#a25530", fontWeight: 700 }}>LEAD INTELLIGENCE & CTI</div>
            <h3>{consultation.customerName} 고객 상담 관리</h3>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="닫기"><X size={18} /></Button>
        </header>

        <div className="admin-drawer-body">
          {/* 1. 고객 기본 정보 및 PIPA 마스킹 해제 */}
          <section className="admin-drawer-section">
            <div className="admin-info-grid">
              <div><small>고객명</small><strong>{consultation.customerName}</strong></div>
              <div>
                <small>연락처 (PIPA 보호)</small>
                <strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  {unmaskedPhone || masked}
                  <button type="button" onClick={handleUnmaskToggle} disabled={unmaskMutation.isPending} style={{ border: "none", background: "none", cursor: "pointer", color: "#a25530" }} title="WORM 감사 로그 기록 후 마스킹 해제">
                    {unmaskedPhone ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </strong>
              </div>
              <div><small>희망 지역</small><strong>{consultation.region || "전국"}</strong></div>
              <div><small>상담 희망 시간</small><strong>{consultation.preferredTime || "상시 가능"}</strong></div>
            </div>
          </section>

          {/* 2. 담당 상담원 스마트 배정 */}
          <section className="admin-drawer-section" style={{ background: "#fffaf4", border: "1px solid #ebdcd0", borderRadius: "8px", padding: "10px 12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#3b2c21" }}><UserCheck size={14} style={{ display: "inline", marginRight: "4px" }} />담당 배정</span>
              <select value={selectedAssignee} onChange={(e) => handleAssigneeChange(e.target.value)} style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid #d4c5b6", fontSize: "12px", fontWeight: 600 }}>
                <option value="">미배정 (선택하세요)</option>
                {activeAgents.map((a) => {
                  const statusLabel = a.workStatus === "on_duty" ? "출근" : a.workStatus === "break" ? "자리비움" : a.workStatus === "meeting" ? "외근" : "퇴근";
                  return <option key={a.openId || a.id} value={a.openId || a.id}>{a.name || a.email?.split("@")[0]} ({statusLabel} · {a.role})</option>;
                })}
              </select>
            </div>
          </section>

          {/* 3. CTI 통화 이력 입력 */}
          <section className="admin-drawer-section">
            <h4 style={{ fontSize: "12px", fontWeight: 700, color: "#5c4738", marginBottom: "8px" }}>CTI 통화 및 상담 기록</h4>
            <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
              <select value={callResult} onChange={(e) => setCallResult(e.target.value)} style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid #d4c5b6", fontSize: "11px", fontWeight: 600 }}>
                <option value="completed">상담 완료</option>
                <option value="no_answer">부재중 / 재통화</option>
                <option value="busy">통화중</option>
                <option value="wrong_number">결번 / 수신거부</option>
              </select>
            </div>
            <form onSubmit={handleSendActivity} style={{ display: "flex", gap: "6px" }}>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="통화 내용 요약 및 고객 요청사항..." />
              <Button type="submit" size="sm" disabled={!note.trim() || addActivity.isPending}><Send size={13} className="mr-1" /> 저장</Button>
            </form>
          </section>

          {/* 4. 통합 활동 타임라인 */}
          <section className="admin-drawer-section">
            <h4 style={{ fontSize: "12px", fontWeight: 700, color: "#5c4738", marginBottom: "8px" }}>상담 타임라인</h4>
            <AdminLeadTimeline consultationId={consultation.id} />
          </section>
        </div>
      </aside>
    </div>
  );
}
