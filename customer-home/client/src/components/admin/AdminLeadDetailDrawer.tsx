import React, { useState, useEffect } from "react";
import { X, Eye, EyeOff, UserCheck, PhoneCall, Lock, Unlock, FileText, Calendar, User, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminLeadTimeline } from "@/components/admin/AdminLeadTimeline"; import { AdminLeadCtiSection } from "@/components/admin/AdminLeadCtiSection";
import { LeadQuoteSimulator } from "@/components/admin/LeadQuoteSimulator"; import { EstimateEditor } from "@/components/admin/EstimateEditor";
import { AppointmentCalendar } from "@/components/admin/AppointmentCalendar"; import { LeadMessagesPanel } from "@/components/admin/LeadMessagesPanel"; import { LeadSmsPanel } from "@/components/admin/LeadSmsPanel";
import { LeadIntakePanel } from "@/components/admin/LeadIntakePanel"; import { PiiWatermark } from "@/components/admin/PiiWatermark";
import { AdminUserPurgeLeadModal } from "@/components/admin/AdminUserPurgeLeadModal";
import { usePiiVisibilityGuard } from "./usePiiVisibilityGuard";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { openEstimatePdfWindow } from "@/lib/pdfEstimateUtils";
import { canMakePhoneCall, getContactPreferenceBadge } from "@/lib/contactGuard";
import { useI18n } from "@/lib/i18n/useI18n"; import { canForceUnlock as canForceUnlockRole } from "@/lib/adminUiPerms";
import "./AdminLeadDetailDrawer.css";

export function formatPreferredTime(t: unknown): string {
  if (!t) return "상시 가능";
  if (typeof t === "string") return t.trim() || "상시 가능";
  if (typeof t === "object") {
    const o = t as Record<string, unknown>, c = o.slot ?? o.preferredTimeSlot ?? o.time ?? o.label ?? o.text ?? o.value ?? o.formatted;
    if (typeof c === "string" && c.trim()) return c.trim();
    for (const v of Object.values(o)) { if (typeof v === "string" && v.trim()) return v.trim(); if (typeof v === "number") return String(v); }
  }
  return "상시 가능";
}

interface LeadDetailDrawerProps {
  consultation: {
    id: string; customerName: string; phone: string; region?: string | null; status: string; preferredTime?: any; assigneeId?: string | null; assigneeName?: string | null; quoteSnapshot?: any; marketingConsentAt?: string | null; nightConsentAt?: string | null;
  };
  onClose: () => void;
}

export function AdminLeadDetailDrawer({ consultation, onClose }: LeadDetailDrawerProps) {
  const { t } = useI18n();
  const detailQuery = trpc.adminOps?.leadDetail?.useQuery ? trpc.adminOps.leadDetail.useQuery({ consultationId: consultation.id }) : { data: null };
  const lead = { ...consultation, ...(detailQuery.data ?? {}) };
  const [activeTab, setActiveTab] = useState<"intake" | "estimate" | "appointment">("intake"), [unmaskedPhone, setUnmaskedPhone] = useState<string | null>(null);
  const [note, setNote] = useState(""), [selectedAssignee, setSelectedAssignee] = useState(consultation.assigneeId || "");
  const [isCalling, setIsCalling] = useState(false), [callSeconds, setCallSeconds] = useState(0), [lockInfo, setLockInfo] = useState<{ isLocked: boolean; lockedBy?: any }>({ isLocked: false });
  const [showPurgeModal, setShowPurgeModal] = useState(false);

  usePiiVisibilityGuard({ onHidden: () => setUnmaskedPhone(null) });

  const utils = trpc.useUtils(), meQuery = trpc.admin.me.useQuery(), usersQuery = trpc.admin.listAssignees.useQuery(undefined, { retry: false });
  const reissueQuery = trpc.consultationPortal?.getReissueStatus ? trpc.consultationPortal.getReissueStatus.useQuery({ consultationId: consultation.id }, { refetchInterval: 60000, refetchIntervalInBackground: false }) : { data: null };
  const lockMut = trpc.consultationLocks.lockConsultation.useMutation({ onSuccess: (res) => setLockInfo(res) });
  const unlockMut = trpc.consultationLocks.unlockConsultation.useMutation(), heartbeatMut = trpc.consultationLocks.heartbeatLock.useMutation();
  const releaseLockMut = trpc.crmActivities.releaseLock.useMutation();
  const forceUnlockMut = trpc.consultationLocks.forceUnlockConsultation.useMutation({
    onSuccess: () => { toast.success("팀장 전결로 상담 잠금을 해제했습니다."); setLockInfo({ isLocked: false }); }, onError: (err) => toast.error(err.message || "해제 실패."),
  });

  const purgeLeadPii = trpc.admin.purgeLeadPii.useMutation({
    onSuccess: () => {
      toast.success("고객 개인정보가 즉시 파기되었습니다."); setShowPurgeModal(false);
      utils.adminOps.consultationRequests.invalidate(); utils.crmActivities.list.invalidate({ consultationId: consultation.id });
      utils.leadInbox.list.invalidate(); onClose();
    },
    onError: (err: any) => toast.error(err.message || "개인정보 파기 실패."),
  });

  useEffect(() => {
    lockMut.mutate({ consultationId: consultation.id });
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => { unlockMut.mutate({ consultationId: consultation.id }); releaseLockMut.mutate({ consultationId: consultation.id, reason: "tab_closed" }); window.removeEventListener("keydown", handleKey); };
  }, [consultation.id]);

  useEffect(() => {
    const timer = setInterval(() => { if (!lockInfo.isLocked) heartbeatMut.mutate({ consultationId: consultation.id }); }, isCalling ? 60000 : 180000);
    return () => clearInterval(timer);
  }, [consultation.id, isCalling, lockInfo.isLocked]);

  const unmaskMutation = trpc.adminOps.unmaskConsultationPhone.useMutation({ onSuccess: (res) => { setUnmaskedPhone(res.phone); toast.success("전화번호 복호화 완료 (WORM 감사로그)"); }, onError: (err) => toast.error(err.message || "마스킹 해제 실패.") });
  const addActivity = trpc.crmActivities.add.useMutation({ onSuccess: () => { setNote(""); setCallSeconds(0); utils.crmActivities.list.invalidate({ consultationId: consultation.id }); toast.success("상담 이력이 등록되었습니다."); }, onError: (err) => toast.error(err.message || "이력 등록 실패.") });
  const updateLead = trpc.adminOps.updateConsultationRequest.useMutation({ onSuccess: () => { utils.adminOps.consultationRequests.invalidate(); toast.success("상담원이 배정되었습니다."); }, onError: (err) => toast.error(err.message || "배정 실패.") });
  const autoAssignMut = trpc.crmDispatcher.autoAssign.useMutation({ onSuccess: (res) => { setSelectedAssignee(res.assignedToUserId); utils.adminOps.consultationRequests.invalidate(); utils.crmActivities.list.invalidate({ consultationId: consultation.id }); toast.success(`출근 상담원 [${res.assigneeName}]에게 자동 배정되었습니다.`); }, onError: (err) => toast.error(err.message || "자동 배정 실패.") });
  const sendSmsMut = trpc.crmDispatcher.prepareSmsTemplate.useMutation({
    onSuccess: (res) => {
      if (typeof navigator !== "undefined" && navigator.clipboard) navigator.clipboard.writeText(res.text).catch(() => {});
      utils.crmActivities.list.invalidate({ consultationId: consultation.id }); toast.success("문자 문구를 복사했습니다. 상담원 휴대폰으로 발송하세요.");
    }, onError: (err) => toast.error(err.message || "문자 문구 생성 실패."),
  });

  const isLockedByOther = lockInfo.isLocked;
  const canForceUnlock = canForceUnlockRole(meQuery.data?.role);
  const isPresident = meQuery.data?.role === "president" || meQuery.data?.role === "super_admin";
  const masked = lead.phone ? lead.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1-****-$2") : "연락처 없음";
  const activeAgents = (usersQuery.data ?? []).filter((u) => u.role === "agent" || u.role === "manager");
  const callGuard = canMakePhoneCall((lead as any).contactPreference, { isManagerOverride: canForceUnlock });
  const contactBadge = getContactPreferenceBadge((lead as any).contactPreference);

  return (
    <div className="admin-drawer-overlay" onClick={onClose}>
      <aside className="admin-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <PiiWatermark />
        <header className="admin-drawer-header">
          <div><div style={{ fontSize: "10px", color: "var(--admin-accent-text)", fontWeight: 700 }}>{t("admin.drawer.leadIntelligence")}</div><h3>{(consultation.customerName ?? (consultation as any).name)} 고객 상담 관리</h3></div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="닫기"><X size={18} /></Button>
        </header>

        {reissueQuery.data?.hasReissueRequest && (
          <div style={{ background: "color-mix(in srgb, var(--admin-warning) 15%, var(--admin-card))", borderBottom: "1px solid var(--admin-warning-border)", padding: "8px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", color: "var(--admin-text-main)" }}>
            <span style={{ fontWeight: 700 }}>⚠️ [재발급 요청] 고객 포털 링크 재발급 대기</span>
          </div>
        )}

        {isLockedByOther && (
          <div style={{ background: "color-mix(in srgb, var(--admin-danger) 15%, var(--admin-card))", borderBottom: "1px solid color-mix(in srgb, var(--admin-danger) 30%, transparent)", padding: "10px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "var(--admin-danger-text)" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700 }}><Lock size={14} /> {lockInfo.lockedBy?.name || "다른 상담원"}이(가) 상담 진행 중입니다</span>
            {canForceUnlock && (<Button size="sm" variant="outline" disabled={forceUnlockMut.isPending} onClick={() => { if (window.confirm("상담원이 진행 중인 상담 잠금을 강제로 해제하시겠습니까?")) forceUnlockMut.mutate({ consultationId: consultation.id }); }} style={{ height: "24px", fontSize: "11px", borderColor: "var(--admin-danger)", color: "var(--admin-danger-text)" }}><Unlock size={12} className="mr-1" /> 팀장 해제</Button>)}
          </div>
        )}

        <div className="admin-drawer-tabs">
          {([["intake", "인테이크", User], ["estimate", "견적", FileText], ["appointment", "예약", Calendar]] as const).map(([key, label, Icon]) => (
            <button key={key} type="button" onClick={() => setActiveTab(key)} className={`admin-drawer-tab-btn ${activeTab === key ? "is-active" : ""}`}><Icon size={14} /> {label}</button>
          ))}
        </div>

        <div className="admin-drawer-body" style={{ overflowY: "auto" }}>
          {activeTab === "intake" && (
            <>
              <section className="admin-drawer-section">
                <div className="admin-info-grid">
                  <div><small>고객명</small><strong>{(consultation.customerName ?? (consultation as any).name)}</strong></div>
                  <div data-pii="true"><small>연락처 (PIPA)</small><strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>{unmaskedPhone ? (<a href={`tel:${unmaskedPhone}`} style={{ color: "var(--admin-accent-text)", textDecoration: "underline", display: "flex", alignItems: "center", gap: "4px" }}><PhoneCall size={12} /> {unmaskedPhone}</a>) : (masked)}<button type="button" onClick={() => (unmaskedPhone ? setUnmaskedPhone(null) : unmaskMutation.mutate({ consultationId: consultation.id }))} disabled={unmaskMutation.isPending} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--admin-accent-text)" }}>{unmaskedPhone ? <EyeOff size={14} /> : <Eye size={14} />}</button></strong></div>
                  <div><small>희망 지역</small><strong>{consultation.region || "전국"}</strong></div>
                  <div><small>상담 희망 시간</small><strong>{formatPreferredTime(consultation.preferredTime)}</strong></div>
                  {consultation.quoteSnapshot && (<div style={{ gridColumn: "span 2", background: "var(--admin-bg)", padding: "4px 8px", borderRadius: "6px", fontSize: "11px" }}><small style={{ color: "var(--admin-text-muted)" }}>견적 스냅샷 ({consultation.quoteSnapshot.channel === "special" ? "특판" : "일반"}):</small> <strong>월 {consultation.quoteSnapshot.monthlyFee?.toLocaleString() ?? 0}원</strong></div>)}
                  {(consultation as any).planJson?.installCheck && (<div style={{ gridColumn: "span 2", background: "color-mix(in srgb, var(--admin-accent-text) 15%, var(--admin-card))", padding: "4px 8px", borderRadius: "6px", fontSize: "11px", color: "var(--admin-text-main)" }}><small style={{ color: "var(--admin-accent-text)" }}>설치 환경 진단 (installCheck):</small> <strong>{(consultation as any).planJson.installCheck.status === "ok" ? "✅ 적합" : "⚠️ 사전 조치 필요"}</strong></div>)}
                  {(() => {
                    const mAt = (consultation as any).marketingConsentAt ? new Date((consultation as any).marketingConsentAt) : null, isM = Boolean(mAt && !isNaN(mAt.getTime())), isN = Boolean((consultation as any).nightConsentAt), isRe = isM && mAt && (Date.now() - mAt.getTime() > 2 * 365 * 24 * 60 * 60 * 1000), dtStr = isM && mAt ? `${mAt.getFullYear()}.${String(mAt.getMonth() + 1).padStart(2, "0")}.${String(mAt.getDate()).padStart(2, "0")}` : "";
                    return (<div style={{ gridColumn: "span 2", display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--admin-bg)", padding: "4px 8px", borderRadius: "6px", fontSize: "11px" }}><div><small style={{ color: "var(--admin-text-muted)", marginRight: "6px" }}>{t("admin.drawer.consentMarketing")}:</small><strong>{isM ? `○ (${dtStr})` : "×"} · {t("admin.drawer.consentNight")} {isN ? "○" : "×"}</strong></div>{isRe && (<span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-danger-text)", background: "var(--admin-danger-soft)", padding: "1px 6px", borderRadius: "4px" }}>⚠️ {t("admin.drawer.reconsentNeeded")}</span>)}</div>);
                  })()}
                  <div style={{ gridColumn: "span 2", background: contactBadge.isNoCall ? "color-mix(in srgb, var(--admin-danger) 15%, var(--admin-card))" : "color-mix(in srgb, var(--admin-accent-text) 15%, var(--admin-card))", padding: "4px 8px", borderRadius: "6px", fontSize: "11px", color: "var(--admin-text-main)" }}><small>연락 가드 (contactGuard): {callGuard.reason}</small> <strong>{contactBadge.text}</strong></div>
                </div>
                <div style={{ marginTop: "10px", display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                  {isPresident && (<Button size="sm" variant="outline" disabled={purgeLeadPii.isPending} style={{ height: "24px", fontSize: "11px", borderColor: "var(--admin-danger)", color: "var(--admin-danger-text)", fontWeight: 700 }} onClick={() => setShowPurgeModal(true)}><Trash2 size={12} className="mr-1" /> 개인정보 즉시 파기</Button>)}
                  <Button size="sm" variant="outline" style={{ height: "24px", fontSize: "11px", borderColor: "var(--admin-accent-text)", color: "var(--admin-accent-text)", fontWeight: 700 }} onClick={() => openEstimatePdfWindow({ selectedProducts: [], term: "5", totalMonthlyFee: 0, formattedTotalMonthlyFee: "상담 시 확정", customerName: consultation.customerName, customerPhone: unmaskedPhone || consultation.phone })}>📄 맞춤 견적서</Button>
                </div>
              </section>

              <section className="admin-drawer-section"><LeadIntakePanel consultationId={consultation.id} onStatusChanged={() => utils.consultations.invalidate()} /></section>

              <section className="admin-drawer-section">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-text-main)" }}><UserCheck size={14} style={{ display: "inline", marginRight: "4px" }} />담당 배정</span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <Button size="sm" variant="outline" onClick={() => autoAssignMut.mutate({ consultationId: consultation.id })} disabled={autoAssignMut.isPending || isLockedByOther} style={{ height: "26px", fontSize: "11px", borderColor: "var(--admin-accent-text)", color: "var(--admin-accent-text)", fontWeight: 700 }}>⚡ 자동 배정</Button>
                    <select value={selectedAssignee} onChange={(e) => {
                      const val = e.target.value; setSelectedAssignee(val);
                      const target = (usersQuery.data ?? []).find((u) => u.openId === val || u.id === val);
                      updateLead.mutate({ id: consultation.id, assigneeId: val || undefined, assigneeName: target?.name || "미배정" });
                    }} disabled={isLockedByOther} style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid var(--admin-card-border)", fontSize: "12px", fontWeight: 600, background: "var(--admin-card)", color: "var(--admin-text-main)" }}>
                      <option value="">미배정 (선택)</option>
                      {activeAgents.map((a) => (<option key={a.openId || a.id} value={a.openId || a.id}>{a.name} ({a.status === "on_duty" ? "출근" : "대기"})</option>))}
                    </select>
                  </div>
                </div>
              </section>

              <AdminLeadCtiSection
                consultation={consultation} isLockedByOther={isLockedByOther} isCalling={isCalling} setIsCalling={setIsCalling}
                callSeconds={callSeconds} setCallSeconds={setCallSeconds} callResult="completed" note={note} setNote={setNote}
                onSendSms={(type) => sendSmsMut.mutate({ consultationId: consultation.id, templateType: type, customerName: consultation.customerName, customerPhone: consultation.phone })}
                isSmsPending={sendSmsMut.isPending} onAddActivity={(act) => addActivity.mutate(act)} isAddPending={addActivity.isPending}
              />
              <section className="admin-drawer-section">
                <h4 style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-text-main)", marginBottom: "8px" }}>💬 포털 비동기 메시지</h4>
                <LeadMessagesPanel consultationId={consultation.id} customerName={consultation.customerName} customerPhone={consultation.phone} />
                <LeadSmsPanel consultationId={consultation.id} />
              </section>
              <section className="admin-drawer-section"><h4 style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-text-main)", marginBottom: "8px" }}>상담 타임라인</h4><AdminLeadTimeline consultationId={consultation.id} /></section>
            </>
          )}

          {activeTab === "estimate" && (
            <div className="space-y-4">
              <section className="admin-drawer-section"><LeadQuoteSimulator lead={consultation} onQuoteSaved={() => utils.consultations.invalidate()} /></section>
              <section className="admin-drawer-section"><EstimateEditor consultationId={consultation.id} onSaved={() => utils.consultations.invalidate()} /></section>
            </div>
          )}

          {activeTab === "appointment" && (<section className="admin-drawer-section"><AppointmentCalendar consultationId={consultation.id} viewerRole={meQuery.data?.role} customer={{ name: (consultation.customerName ?? (consultation as any).name ?? ""), phone: consultation.phone ?? "", address: (consultation as any).installAddress ?? (consultation as any).address, assigneeId: consultation.assigneeId ?? undefined, assigneeName: consultation.assigneeName ?? undefined }} /></section>)}
        </div>

        <AdminUserPurgeLeadModal
          consultationId={consultation.id} customerName={consultation.customerName}
          isOpen={showPurgeModal} isPending={purgeLeadPii.isPending}
          onClose={() => setShowPurgeModal(false)}
          onConfirm={(reason) => purgeLeadPii.mutate({ consultationId: consultation.id, reason })}
        />
      </aside>
    </div>
  );
}