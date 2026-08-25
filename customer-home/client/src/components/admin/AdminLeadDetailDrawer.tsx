import { useState, useEffect, useRef } from "react";
import { X, Send, Eye, EyeOff, UserCheck, PhoneCall, StopCircle, Play, Lock, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminLeadTimeline } from "@/components/admin/AdminLeadTimeline";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import "./AdminLeadDetailDrawer.css";

interface LeadDetailDrawerProps {
  consultation: {
    id: string; customerName: string; phone: string; region?: string | null;
    status: string; preferredTime?: string | null; assigneeId?: string | null; assigneeName?: string | null;
  };
  onClose: () => void;
}

export function AdminLeadDetailDrawer({ consultation, onClose }: LeadDetailDrawerProps) {
  const [unmaskedPhone, setUnmaskedPhone] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [callResult, setCallResult] = useState<string>("completed");
  const [selectedAssignee, setSelectedAssignee] = useState(consultation.assigneeId || "");
  const [isCalling, setIsCalling] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [lockInfo, setLockInfo] = useState<{ isLocked: boolean; lockedBy?: any }>({ isLocked: false });

  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const usersQuery = trpc.admin.listUsers.useQuery(undefined, { retry: false });

  const lockMut = trpc.consultationLocks.lockConsultation.useMutation({ onSuccess: (res) => setLockInfo(res) });
  const unlockMut = trpc.consultationLocks.unlockConsultation.useMutation();
  const forceUnlockMut = trpc.consultationLocks.forceUnlockConsultation.useMutation({
    onSuccess: () => { toast.success("팀장 전결로 상담 잠금을 해제했습니다."); setLockInfo({ isLocked: false }); },
    onError: (err) => toast.error(err.message || "해제 실패."),
  });

  useEffect(() => {
    lockMut.mutate({ consultationId: consultation.id });
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => { unlockMut.mutate({ consultationId: consultation.id }); window.removeEventListener("keydown", handleKey); };
  }, [consultation.id]);

  useEffect(() => {
    if (isCalling) timerRef.current = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    else if (timerRef.current) clearInterval(timerRef.current);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isCalling]);

  const formatTimer = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  const unmaskMutation = trpc.adminOps.unmaskConsultationPhone.useMutation({
    onSuccess: (res) => { setUnmaskedPhone(res.phone); toast.success("전화번호 복호화 완료 (WORM 감사로그 기록)"); },
    onError: (err) => toast.error(err.message || "마스킹 해제 실패."),
  });

  const addActivity = trpc.crmActivities.add.useMutation({
    onSuccess: () => {
      setNote(""); setCallSeconds(0);
      utils.crmActivities.list.invalidate({ consultationId: consultation.id });
      toast.success("CTI 상담 이력이 등록되었습니다.");
    },
    onError: (err) => toast.error(err.message || "이력 등록 실패."),
  });

  const updateLead = trpc.adminOps.updateConsultationRequest.useMutation({
    onSuccess: () => { utils.adminOps.consultationRequests.invalidate(); toast.success("담당자가 배정되었습니다."); },
    onError: (err) => toast.error(err.message || "배정 실패."),
  });

  const autoAssignMut = trpc.crmDispatcher.autoAssign.useMutation({
    onSuccess: (res) => {
      setSelectedAssignee(res.assignedToUserId);
      utils.adminOps.consultationRequests.invalidate();
      utils.crmActivities.list.invalidate({ consultationId: consultation.id });
      toast.success(`출근 상담원 [${res.assigneeName}]에게 자동 배정되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "자동 배정 실패."),
  });

  const sendSmsMut = trpc.crmDispatcher.sendQuickSms.useMutation({
    onSuccess: (res) => {
      utils.crmActivities.list.invalidate({ consultationId: consultation.id });
      toast.success(res.message);
    },
    onError: (err) => toast.error(err.message || "SMS 발송 실패."),
  });

  const handleAssigneeChange = (assigneeOpenId: string) => {
    setSelectedAssignee(assigneeOpenId);
    const target = (usersQuery.data ?? []).find((u) => u.openId === assigneeOpenId || u.id === assigneeOpenId);
    updateLead.mutate({ id: consultation.id, assigneeId: assigneeOpenId || undefined, assigneeName: target?.name || "미배정" });
  };

  const isLockedByOther = lockInfo.isLocked;
  const canForceUnlock = meQuery.data?.role === "manager" || meQuery.data?.role === "president" || meQuery.data?.role === "developer";
  const masked = consultation.phone ? consultation.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1-****-$2") : "연락처 없음";
  const activeAgents = (usersQuery.data ?? []).filter((u) => u.role === "agent" || u.role === "manager");

  return (
    <div className="admin-drawer-overlay" onClick={onClose}>
      <aside className="admin-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <header className="admin-drawer-header">
          <div>
            <div style={{ fontSize: "10px", color: "#a25530", fontWeight: 700 }}>LEAD INTELLIGENCE & COLLISION GUARD</div>
            <h3>{consultation.customerName} 고객 상담 관리</h3>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="닫기"><X size={18} /></Button>
        </header>

        {isLockedByOther && (
          <div style={{ background: "#fef2f2", borderBottom: "1px solid #fecaca", padding: "10px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#991b1b" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700 }}>
              <Lock size={14} color="#dc2626" /> {lockInfo.lockedBy?.name || "다른 상담원"}이(가) 상담 진행 중입니다 (수정 잠금)
            </span>
            {canForceUnlock && (
              <Button size="sm" variant="outline" onClick={() => forceUnlockMut.mutate({ consultationId: consultation.id })} style={{ height: "24px", fontSize: "11px", borderColor: "#dc2626", color: "#dc2626" }}>
                <Unlock size={12} className="mr-1" /> 팀장 강제 해제
              </Button>
            )}
          </div>
        )}

        <div className="admin-drawer-body">
          <section className="admin-drawer-section">
            <div className="admin-info-grid">
              <div><small>고객명</small><strong>{consultation.customerName}</strong></div>
              <div>
                <small>연락처 (PIPA / Click-to-Call)</small>
                <strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  {unmaskedPhone ? (
                    <a href={`tel:${unmaskedPhone}`} style={{ color: "#a25530", textDecoration: "underline", display: "flex", alignItems: "center", gap: "4px" }}><PhoneCall size={12} /> {unmaskedPhone}</a>
                  ) : (masked)}
                  <button type="button" onClick={() => (unmaskedPhone ? setUnmaskedPhone(null) : unmaskMutation.mutate({ consultationId: consultation.id }))} disabled={unmaskMutation.isPending} style={{ border: "none", background: "none", cursor: "pointer", color: "#a25530" }}>
                    {unmaskedPhone ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </strong>
              </div>
              <div><small>희망 지역</small><strong>{consultation.region || "전국"}</strong></div>
              <div><small>상담 희망 시간</small><strong>{consultation.preferredTime || "상시 가능"}</strong></div>
            </div>
          </section>

          <section className="admin-drawer-section" style={{ background: "#fffaf4", border: "1px solid #ebdcd0", borderRadius: "8px", padding: "10px 12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#3b2c21" }}><UserCheck size={14} style={{ display: "inline", marginRight: "4px" }} />담당 배정</span>
              <div style={{ display: "flex", gap: "6px" }}>
                <Button size="sm" variant="outline" onClick={() => autoAssignMut.mutate({ consultationId: consultation.id })} disabled={autoAssignMut.isPending || isLockedByOther} style={{ height: "26px", fontSize: "11px", borderColor: "#a25530", color: "#a25530", background: "#ffffff", fontWeight: 700 }}>
                  ⚡ 자동 배정
                </Button>
                <select value={selectedAssignee} onChange={(e) => handleAssigneeChange(e.target.value)} disabled={isLockedByOther} style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid #d4c5b6", fontSize: "12px", fontWeight: 600, background: "#ffffff" }}>
                  <option value="">미배정 (선택)</option>
                  {activeAgents.map((a) => (
                    <option key={a.openId || a.id} value={a.openId || a.id}>{a.name || a.email?.split("@")[0]} ({a.workStatus === "on_duty" ? "출근" : "자리비움"})</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="admin-drawer-section">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <h4 style={{ fontSize: "12px", fontWeight: 700, color: "#5c4738" }}>CTI 통화 & 1-Click SMS</h4>
              {!isCalling ? (
                <Button size="sm" variant="outline" onClick={() => { setIsCalling(true); setCallSeconds(0); toast.info("CTI 통화 시작"); }} disabled={isLockedByOther} style={{ height: "26px", fontSize: "11px", borderColor: "#059669", color: "#059669", background: "#ffffff", fontWeight: 700 }}>
                  <Play size={11} className="mr-1" /> 통화 시작
                </Button>
              ) : (
                <Button size="sm" variant="destructive" onClick={() => { setIsCalling(false); setNote((p) => `[통화시간 ${formatTimer(callSeconds)}] ${p}`); }} style={{ height: "26px", fontSize: "11px", background: "#dc2626", color: "#ffffff", fontWeight: 700 }}>
                  <StopCircle size={11} className="mr-1" /> 통화 종료 ({formatTimer(callSeconds)})
                </Button>
              )}
            </div>

            <div style={{ display: "flex", gap: "6px", marginBottom: "8px", flexWrap: "wrap" }}>
              <Button size="sm" variant="outline" onClick={() => sendSmsMut.mutate({ consultationId: consultation.id, templateType: "quote_schedule", customerName: consultation.customerName, customerPhone: consultation.phone })} disabled={sendSmsMut.isPending || isLockedByOther} style={{ height: "24px", fontSize: "10px", borderColor: "#bfdbfe", color: "#1d4ed8", background: "#eff6ff", fontWeight: 700 }}>📅 견적안내</Button>
              <Button size="sm" variant="outline" onClick={() => sendSmsMut.mutate({ consultationId: consultation.id, templateType: "missed_call", customerName: consultation.customerName, customerPhone: consultation.phone })} disabled={sendSmsMut.isPending || isLockedByOther} style={{ height: "24px", fontSize: "10px", borderColor: "#fde68a", color: "#b45309", background: "#fffbeb", fontWeight: 700 }}>📞 부재중</Button>
              <Button size="sm" variant="outline" onClick={() => sendSmsMut.mutate({ consultationId: consultation.id, templateType: "showroom_link", customerName: consultation.customerName, customerPhone: consultation.phone })} disabled={sendSmsMut.isPending || isLockedByOther} style={{ height: "24px", fontSize: "10px", borderColor: "#fed7aa", color: "#c2410c", background: "#fff7ed", fontWeight: 700 }}>📱 3D쇼룸</Button>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); if (note.trim()) addActivity.mutate({ consultationId: consultation.id, type: "call", note: `[${callResult}] ${note.trim()}`, metadata: { callResult, callSeconds } }); }} style={{ display: "flex", gap: "6px" }}>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="통화 요약 메모..." disabled={isLockedByOther} />
              <Button type="submit" size="sm" disabled={!note.trim() || addActivity.isPending || isLockedByOther}><Send size={13} className="mr-1" /> 저장</Button>
            </form>
          </section>

          <section className="admin-drawer-section">
            <h4 style={{ fontSize: "12px", fontWeight: 700, color: "#5c4738", marginBottom: "8px" }}>상담 타임라인</h4>
            <AdminLeadTimeline consultationId={consultation.id} />
          </section>
        </div>
      </aside>
    </div>
  );
}
