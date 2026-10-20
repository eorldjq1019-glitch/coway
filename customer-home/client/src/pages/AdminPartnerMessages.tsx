import { useState, useEffect } from "react";
import { CheckCircle2, FileText, RefreshCw, RotateCcw, SendHorizontal, XCircle } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import AdminShell from "./AdminShell";
import { sortMessageJobs } from "@/lib/listSort";
import { LIST_SORT_TEXT } from "@/lib/listSortText";
import { fmtKst } from "@/lib/adminDate";
import {
  formatMessageStatus,
  formatTemplateKey,
  formatMessageError,
  isSmsSendActive,
} from "@/components/admin/partner-messages/messageLabels";
import type { MessageTemplateItem } from "./adminPartner/MessageTemplateCard";
import type { MessageJobItem } from "./adminPartner/MessageJobCard";
import "./AdminPartnerStyles.css";

function TemplateCardItem({ template, onSave, saving }: {
  template: MessageTemplateItem;
  onSave: (data: { templateKey: string; name: string; channel: "sms" | "kakao"; body: string; enabled: boolean }) => void;
  saving?: boolean;
}) {
  const [bodyText, setBodyText] = useState(template.body);
  useEffect(() => { setBodyText(template.body); }, [template.body]);
  const save = () => onSave({ ...template, body: bodyText });

  return (
    <article className="template-card">
      <div className="template-card-header">
        <strong style={{ color: "var(--admin-text-main)" }}>{formatTemplateKey(template.templateKey, template.name)}</strong>
        <small>{template.channel === "sms" ? "문자" : "카카오"}</small>
      </div>
      <textarea value={bodyText} disabled={saving} onChange={(e) => setBodyText(e.target.value)} onBlur={() => bodyText !== template.body && save()} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "0.5rem" }}>
        <label style={{ fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--admin-text-main)" }}>
          <input type="checkbox" checked={template.enabled} disabled={saving} onChange={(e) => onSave({ ...template, body: bodyText, enabled: e.target.checked })} />
          자동 발송 활성화
        </label>
        <button type="button" disabled={saving || bodyText === template.body} onClick={save} style={{ fontSize: "0.8rem", padding: "0.25rem 0.6rem", borderRadius: "4px" }}>
          {saving ? "저장 중..." : "저장"}
        </button>
      </div>
    </article>
  );
}

function JobCardItem({ job, onUpdateStatus, isPending }: {
  job: MessageJobItem;
  onUpdateStatus: (input: { id: string; status: MessageJobItem["status"]; error?: string }) => void;
  isPending: boolean;
}) {
  const normalizedStatus = job.status.toLowerCase();
  return (
    <article className="message-job-card">
      <div>
        <span className={`message-badge ${normalizedStatus}`}>{formatMessageStatus(job.status)}</span>
        <div style={{ fontWeight: 600, marginTop: "0.3rem", color: "var(--admin-text-main)" }}>
          {job.leadName ?? "신청자"} · {formatTemplateKey(job.templateKey)}
        </div>
        <p style={{ margin: "0.3rem 0", fontSize: "0.85rem", color: "var(--admin-text-main)" }}>{job.body}</p>
        <small style={{ color: "var(--admin-text-muted)" }}>
          {job.scheduledAt ? fmtKst(job.scheduledAt, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "예약 없음"}
        </small>
        {job.lastError && (
          <small style={{ display: "block", color: "var(--admin-danger-text)" }}>
            최근 오류: {formatMessageError(job.lastError)}
          </small>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
        {job.status === "failed" ? (
          <button type="button" className="partner-btn-outline" onClick={() => onUpdateStatus({ id: job.id, status: "scheduled" })} disabled={isPending}>
            <RotateCcw size={14} /> 재시도
          </button>
        ) : ["draft", "scheduled"].includes(job.status) ? (
          <button type="button" className="partner-btn-outline" onClick={() => onUpdateStatus({ id: job.id, status: "ready" })} disabled={isPending}>
            <CheckCircle2 size={14} /> 준비 완료
          </button>
        ) : null}
        {!["sent", "cancelled"].includes(job.status) && (
          <button type="button" className="partner-btn-outline partner-btn-danger" onClick={() => onUpdateStatus({ id: job.id, status: "failed", error: "외부 메시지 채널 연결 전 발송 보류" })} disabled={isPending}>
            <XCircle size={14} /> 보류
          </button>
        )}
      </div>
    </article>
  );
}

function MessagesContent() {
  const flagsQuery = trpc.featureFlags.publicFlags.useQuery();
  const smsActive = isSmsSendActive(flagsQuery.data?.flags, flagsQuery.isLoading);
  const templates = trpc.partnerAdmin.templates.useQuery(undefined, { enabled: smsActive });
  const queue = trpc.partnerAdmin.messageQueue.useQuery(undefined, { enabled: smsActive });
  const utils = trpc.useUtils();

  const updateTemplate = trpc.partnerAdmin.upsertTemplate.useMutation({
    onSuccess: () => { utils.partnerAdmin.templates.invalidate(); toast.success("템플릿을 저장했습니다."); },
    onError: (error) => toast.error(error.message),
  });

  const updateJob = trpc.partnerAdmin.updateMessageJob.useMutation({
    onSuccess: () => { utils.partnerAdmin.messageQueue.invalidate(); toast.success("발송 큐 상태를 업데이트했습니다."); },
    onError: (error) => toast.error(error.message),
  });

  if (!flagsQuery.isLoading && !smsActive) {
    return (
      <div className="partner-screen">
        <div className="partner-heading">
          <div>
            <h1>문자 발송 준비</h1>
            <span>문자 기능이 꺼져 있어 발송 준비 목록을 쓰지 않습니다. 켜는 곳: 개발자 → 기능 스위치 → 상담원 문자 발송</span>
          </div>
        </div>
        <ExperienceState kind="empty" title="문자 기능이 꺼져 있어 발송 준비 목록을 쓰지 않습니다." description="켜는 곳: 개발자 → 기능 스위치 → 상담원 문자 발송" />
      </div>
    );
  }

  const retryAll = () => { templates.refetch(); queue.refetch(); };

  const templateContent = templates.isLoading ? (
    <ExperienceState kind="loading" title="메시지 템플릿을 불러오고 있어요." description="접수 감사·리마인드·후속 안내 문구를 준비하는 중입니다." />
  ) : templates.isError ? (
    <ExperienceState kind="error" title="메시지 템플릿을 불러오지 못했어요." description="네트워크 상태를 확인한 뒤 다시 시도해 주세요." actionLabel={ADMIN_STATE_TEXT.retry} onAction={retryAll} />
  ) : templates.data?.length ? (
    templates.data.map((t) => <TemplateCardItem key={t.id} template={t} onSave={(d) => updateTemplate.mutate(d)} saving={updateTemplate.isPending} />)
  ) : (
    <ExperienceState kind="empty" title="등록된 메시지 템플릿이 없습니다." description="기본 템플릿을 다시 불러오거나 운영 설정을 확인해 주세요." actionLabel="다시 불러오기" onAction={() => templates.refetch()} />
  );

  const queueContent = queue.isLoading ? (
    <ExperienceState kind="loading" title="발송 준비 큐를 불러오고 있어요." description="예약된 감사·리마인드·후속 안내를 확인하는 중입니다." />
  ) : queue.isError ? (
    <ExperienceState kind="error" title="발송 준비 큐를 불러오지 못했어요." description="네트워크 상태를 확인한 뒤 다시 시도해 주세요." actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => queue.refetch()} />
  ) : queue.data?.length ? (
    <div className="message-queue-list">
      {sortMessageJobs(queue.data).map((job) => (
        <JobCardItem key={job.id} job={job} onUpdateStatus={(data) => updateJob.mutate(data)} isPending={updateJob.isPending} />
      ))}
    </div>
  ) : (
    <ExperienceState kind="empty" title="생성된 발송 준비 항목이 없습니다." description="새 상담이 와도 자동으로 만들어지지 않습니다. 문자는 상담 화면에서 상담원이 직접 보냅니다." />
  );

  return (
    <div className="partner-screen">
      <div className="partner-heading">
        <div>
          <h1>문자 발송 준비</h1>
          <span>외부 메시지 채널 연결 전, 템플릿·대상·예약 시간·발송 이력을 안전하게 관리합니다.</span>
        </div>
        <button className="partner-btn-outline" type="button" onClick={retryAll}>
          <RefreshCw size={15} /> 새로고침
        </button>
      </div>
      <div className="partner-grid-2">
        <section className="partner-section">
          <div className="partner-section-heading">
            <FileText size={18} />
            <div><h2>메시지 템플릿</h2><p>이름과 상담 희망 시간은 자동으로 치환됩니다.</p></div>
          </div>
          {templateContent}
        </section>
        <section className="partner-section">
          <div className="partner-section-heading">
            <SendHorizontal size={18} />
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <h2>발송 준비 큐</h2><span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{LIST_SORT_TEXT.activeFirst}</span>
              </div>
              <p>채널 연결 전에는 전송되지 않으며 상태만 준비됩니다.</p>
            </div>
          </div>
          {queueContent}
        </section>
      </div>
    </div>
  );
}

export function AdminPartnerMessagesContent() {
  return <MessagesContent />;
}

export function AdminPartnerMessagesPage() {
  return (
    <AdminShell eyebrow="PARTNERS" title="문자 발송 준비">
      <AdminPartnerMessagesContent />
    </AdminShell>
  );
}

export { AdminPartnerMessagesContent as AdminPartnerMessages };
export default AdminPartnerMessagesPage;
