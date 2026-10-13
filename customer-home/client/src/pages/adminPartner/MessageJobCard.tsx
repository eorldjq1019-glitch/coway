import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { fmtKst } from "@/lib/adminDate";

export type MessageJobItem = {
  id: string;
  consultationId: string;
  recipient: string;
  templateKey: string;
  channel: "sms" | "kakao";
  body: string;
  scheduledAt?: Date | string | null;
  status: "draft" | "scheduled" | "ready" | "sent" | "failed" | "cancelled";
  attemptCount: number;
  lastError?: string | null;
  leadName?: string | null;
};

export function MessageJobCard({
  job,
  onUpdateStatus,
  isPending,
}: {
  job: MessageJobItem;
  onUpdateStatus: (input: { id: string; status: MessageJobItem["status"]; error?: string }) => void;
  isPending: boolean;
}) {
  return (
    <article className="message-job-card">
      <div>
        <span className={`message-badge ${job.status}`}>{job.status}</span>
        <div style={{ fontWeight: 600, marginTop: "0.3rem", color: "var(--admin-text-main)" }}>
          {job.leadName ?? "신청자"} · {job.templateKey}
        </div>
        <p style={{ margin: "0.3rem 0", fontSize: "0.85rem", color: "var(--admin-text-main)" }}>{job.body}</p>
        <small style={{ color: "var(--admin-text-muted)" }}>
          {job.scheduledAt
            ? fmtKst(job.scheduledAt, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
            : "예약 없음"}
        </small>
        {job.lastError ? (
          <small style={{ display: "block", color: "var(--admin-danger-text)" }}>최근 오류: {job.lastError}</small>
        ) : null}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
        {job.status === "failed" ? (
          <button
            type="button"
            className="partner-btn-outline"
            onClick={() => onUpdateStatus({ id: job.id, status: "scheduled" })}
            disabled={isPending}
          >
            <RotateCcw size={14} /> 재시도
          </button>
        ) : ["draft", "scheduled"].includes(job.status) ? (
          <button
            type="button"
            className="partner-btn-outline"
            onClick={() => onUpdateStatus({ id: job.id, status: "ready" })}
            disabled={isPending}
          >
            <CheckCircle2 size={14} /> 준비 완료
          </button>
        ) : null}
        {!["sent", "cancelled"].includes(job.status) ? (
          <button
            type="button"
            className="partner-btn-outline partner-btn-danger"
            onClick={() =>
              onUpdateStatus({
                id: job.id,
                status: "failed",
                error: "외부 메시지 채널 연결 전 발송 보류",
              })
            }
            disabled={isPending}
          >
            <XCircle size={14} /> 보류
          </button>
        ) : null}
      </div>
    </article>
  );
}
