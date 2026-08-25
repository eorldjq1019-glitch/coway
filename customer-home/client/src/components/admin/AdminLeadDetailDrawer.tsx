import { useState, useEffect, useRef } from "react";
import { X, Send, Phone, Eye, EyeOff, UserCheck, PhoneCall, StopCircle, Play } from "lucide-react";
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

  // CTI 통화 타이머
  const [isCalling, setIsCalling] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isCalling) {
      timerRef.current = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isCalling]);

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const handleStartCall = () => {
    setIsCalling(true);
    setCallSeconds(0);
    toast.info("CTI 통화 측정을 시작했습니다.");
  };

  const handleEndCall = () => {
    setIsCalling(false);
    const durationStr = formatTimer(callSeconds);
    setNote((prev) => `[통화시간 ${durationStr}] ${prev}`);
    toast.success(`통화 종료 (통화시간: ${durationStr})`);
  };

  const utils = trpc.useUtils();
  const usersQuery = trpc.admin.listUsers.useQuery(undefined, { retry: false });

  const unmaskMutation = trpc.adminOps.unmaskConsultationPhone.useMutation({
    onSuccess: (res) => {
      setUnmaskedPhone(res.phone);
      toast.success("전화번호 복호화 완료 (WORM 감사 로그 기록됨)");
    },
    onError: (err) => toast.error(err.message || "마스킹 해제 실패."),
  });

  const addActivity = trpc.crmActivities.add.useMutation({
    onSuccess: () => {
      setNote("");
      setCallSeconds(0);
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

  const handleSendActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    const resultLabel = callResult === "completed" ? "상담완료" : callResult === "no_answer" ? "부재중" : callResult === "busy" ? "통화중" : "결번";
    addActivity.mutate({
      consultationId: consultation.id,
      type: "call",
      note: `[${resultLabel}] ${note.trim()}`,
      metadata: { callResult, callSeconds },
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
          {/* 1. 고객 기본 정보 및 Click-to-Call */}
          <section className="admin-drawer-section">
            <div className="admin-info-grid">
              <div><small>고객명</small><strong>{consultation.customerName}</strong></div>
              <div>
                <small>연락처 (PIPA 보호 / 클릭 시 전화연결)</small>
                <strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  {unmaskedPhone ? (
                    <a href={`tel:${unmaskedPhone}`} style={{ color: "#a25530", textDecoration: "underline", display: "flex", alignItems: "center", gap: "4px" }}>
                      <PhoneCall size={12} /> {unmaskedPhone}
                    </a>
                  ) : (
                    masked
                  )}
                  <button type="button" onClick={() => (unmaskedPhone ? setUnmaskedPhone(null) : unmaskMutation.mutate({ consultationId: consultation.id }))} disabled={unmaskMutation.isPending} style={{ border: "none", background: "none", cursor: "pointer", color: "#a25530" }}>
                    {unmaskedPhone ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </strong>
              </div>
              <div><small>희망 지역</small><strong>{consultation.region || "전국"}</strong></div>
              <div><small>상담 희망 시간</small><strong>{consultation.preferredTime || "상시 가능"}</strong></div>
            </div>
          </section>

          {/* 2. 담당 배정 */}
          <section className="admin-drawer-section" style={{ background: "#fffaf4", border: "1px solid #ebdcd0", borderRadius: "8px", padding: "10px 12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#3b2c21" }}><UserCheck size={14} style={{ display: "inline", marginRight: "4px" }} />담당 배정</span>
              <select value={selectedAssignee} onChange={(e) => handleAssigneeChange(e.target.value)} style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid #d4c5b6", fontSize: "12px", fontWeight: 600 }}>
                <option value="">미배정 (선택하세요)</option>
                {activeAgents.map((a) => (
                  <option key={a.openId || a.id} value={a.openId || a.id}>{a.name || a.email?.split("@")[0]} ({a.workStatus === "on_duty" ? "출근" : a.workStatus === "break" ? "자리비움" : "퇴근"} · {a.role})</option>
                ))}
              </select>
            </div>
          </section>

          {/* 3. CTI 통화 타이머 및 결과 기록 */}
          <section className="admin-drawer-section">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <h4 style={{ fontSize: "12px", fontWeight: 700, color: "#5c4738" }}>CTI 통화 및 상담 기록</h4>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                {!isCalling ? (
                  <Button size="sm" variant="outline" onClick={handleStartCall} style={{ height: "26px", fontSize: "11px", borderColor: "#059669", color: "#059669" }}>
                    <Play size={11} className="mr-1" /> 통화 시작
                  </Button>
                ) : (
                  <Button size="sm" variant="destructive" onClick={handleEndCall} style={{ height: "26px", fontSize: "11px" }}>
                    <StopCircle size={11} className="mr-1" /> 통화 종료 ({formatTimer(callSeconds)})
                  </Button>
                )}
              </div>
            </div>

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

          {/* 4. 활동 타임라인 */}
          <section className="admin-drawer-section">
            <h4 style={{ fontSize: "12px", fontWeight: 700, color: "#5c4738", marginBottom: "8px" }}>상담 타임라인</h4>
            <AdminLeadTimeline consultationId={consultation.id} />
          </section>
        </div>
      </aside>
    </div>
  );
}
