import { useState } from "react";
import { X, Send, Phone, MessageSquare, Clock, ShieldCheck, Eye, EyeOff, UserCheck, FileText, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const [showFullPhone, setShowFullPhone] = useState(false);
  const [note, setNote] = useState("");
  const [activityType, setActivityType] = useState<"call" | "visit" | "quote_sent" | "note">("call");
  const [selectedAssignee, setSelectedAssignee] = useState(consultation.assigneeId || "");

  const utils = trpc.useUtils();
  const usersQuery = trpc.admin.listUsers.useQuery(undefined, { retry: false });
  const activitiesQuery = trpc.crmActivities.list.useQuery({ consultationId: consultation.id });

  const addActivity = trpc.crmActivities.add.useMutation({
    onSuccess: () => {
      setNote("");
      utils.crmActivities.list.invalidate({ consultationId: consultation.id });
      toast.success("상담 이력이 등록되었습니다.");
    },
    onError: (err) => toast.error(err.message || "이력 등록에 실패했습니다."),
  });

  const updateLead = trpc.adminOps.updateConsultationRequest.useMutation({
    onSuccess: () => {
      utils.adminOps.consultationRequests.invalidate();
      toast.success("담당 상담원이 성공적으로 배정되었습니다.");
    },
    onError: (err) => toast.error(err.message || "담당자 배정에 실패했습니다."),
  });

  const handleAssigneeChange = (assigneeOpenId: string) => {
    setSelectedAssignee(assigneeOpenId);
    const targetUser = (usersQuery.data ?? []).find((u) => u.openId === assigneeOpenId || u.id === assigneeOpenId);
    updateLead.mutate({
      id: consultation.id,
      assigneeId: assigneeOpenId || undefined,
      assigneeName: targetUser?.name || targetUser?.email?.split("@")[0] || "미배정",
    });
  };

  const handleQuickTemplate = async (templateName: string, text: string) => {
    const fullMessage = `[코웨이 공식 지점]\n${consultation.customerName} 고객님, ${text}`;
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(fullMessage);
      } catch {}
    }
    addActivity.mutate({
      consultationId: consultation.id,
      type: "quote_sent",
      note: `[발송 & 복사: ${templateName}] ${fullMessage}`,
    });
    toast.success(`${templateName} 문자가 처리되었으며, 문구가 클립보드에 자동 복사되었습니다.`);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    addActivity.mutate({ consultationId: consultation.id, type: activityType, note: note.trim() });
  };

  const activeAgents = (usersQuery.data ?? []).filter((u) => u.role === "agent" || u.role === "manager" || u.role === "president");
  const maskedPhone = consultation.phone ? consultation.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1-****-$2") : "연락처 없음";

  return (
    <div className="admin-drawer-overlay" onClick={onClose}>
      <aside className="admin-drawer-container" onClick={(e) => e.stopPropagation()}>
        <header className="admin-drawer-header">
          <div>
            <div style={{ fontSize: "10px", color: "#a25530", fontWeight: 700 }}>LEAD INTELLIGENCE</div>
            <h3>{consultation.customerName} 고객 상담 관리</h3>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="닫기"><X size={18} /></Button>
        </header>

        <div className="admin-drawer-body">
          {/* 담당자 배정 셀렉터 */}
          <section className="admin-drawer-section" style={{ background: "#fffaf4", border: "1px solid #ebdcd0", borderRadius: "8px", padding: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#3b2c21" }}><UserCheck size={14} style={{ display: "inline", marginRight: "4px" }} />담당 상담원 배정</span>
              <select value={selectedAssignee} onChange={(e) => handleAssigneeChange(e.target.value)} style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid #d4c5b6", fontSize: "12px", fontWeight: 600 }}>
                <option value="">미배정 (선택하세요)</option>
                {activeAgents.map((a) => {
                  const statusLabel = a.workStatus === "on_duty" ? "출근" : a.workStatus === "break" ? "자리비움" : a.workStatus === "meeting" ? "외근" : "퇴근";
                  return (
                    <option key={a.openId || a.id} value={a.openId || a.id}>
                      {a.name || a.email?.split("@")[0]} ({statusLabel} · {a.role})
                    </option>
                  );
                })}
              </select>
            </div>
          </section>

          {/* 표준 안내 메시지 템플릿 */}
          <section className="admin-drawer-section">
            <h4 style={{ fontSize: "12px", fontWeight: 700, color: "#5c4738", marginBottom: "8px" }}>표준 안내 메시지 템플릿</h4>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
              <Button size="sm" variant="outline" onClick={() => handleQuickTemplate("접수 안내", "코웨이 상담 신청이 정상 접수되었습니다. 곧 전문 상담원이 연락드립니다.")}>
                <MessageSquare size={12} className="mr-1" /> 접수 안내
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleQuickTemplate("견적서 링크", "고객님께서 문의하신 코웨이 맞춤 렌탈 견적서 링크를 보내드립니다.")}>
                <FileText size={12} className="mr-1" /> 견적서 발송
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleQuickTemplate("설치 일정", "기사님 배정 및 설치 일정 조율을 위한 안내 메시지입니다.")}>
                <Truck size={12} className="mr-1" /> 설치 일정
              </Button>
            </div>
          </section>

          <section className="admin-drawer-section">
            <h4>기본 고객 정보</h4>
            <div className="admin-drawer-field">
              <span>연락처</span>
              <strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                {showFullPhone ? consultation.phone : maskedPhone}
                <button type="button" style={{ border: 0, background: "transparent", cursor: "pointer", color: "#8c796d" }} onClick={() => setShowFullPhone(!showFullPhone)}>
                  {showFullPhone ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </strong>
            </div>
            <div className="admin-drawer-field"><span>희망 지역</span><strong>{consultation.region || "전국/미지정"}</strong></div>
            <div className="admin-drawer-field"><span>상담 상태</span><strong style={{ color: "#d46f3a" }}>{consultation.status}</strong></div>
          </section>

          <section className="admin-drawer-section">
            <h4>새 상담 메모 등록</h4>
            <form onSubmit={handleAddNote} style={{ display: "grid", gap: "8px" }}>
              <div style={{ display: "flex", gap: "6px" }}>
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="상담 메모, 고객 특이사항 입력..." disabled={addActivity.isPending} />
                <Button type="submit" size="sm" disabled={addActivity.isPending || !note.trim()}><Send size={14} /></Button>
              </div>
            </form>
          </section>

          <section className="admin-drawer-section">
            <h4>상담 타임라인 ({activitiesQuery.data?.length ?? 0})</h4>
            <div className="admin-timeline">
              {activitiesQuery.data?.map((act) => (
                <div className="admin-timeline-item" key={act.id}>
                  <div className="admin-timeline-meta"><strong>{act.actorName}</strong> · {new Date(act.createdAt).toLocaleString("ko-KR")}</div>
                  <div className="admin-timeline-note">{act.note}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
