import { FileText, RefreshCw, SendHorizontal } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import AdminShell from "./AdminShell";
import { MessageTemplateCard } from "./adminPartner/MessageTemplateCard";
import { MessageJobCard } from "./adminPartner/MessageJobCard";
import { sortMessageJobs } from "@/lib/listSort";
import { LIST_SORT_TEXT } from "@/lib/listSortText";
import "./AdminPartnerStyles.css";

function MessagesContent() {
  const templates = trpc.partnerAdmin.templates.useQuery();
  const queue = trpc.partnerAdmin.messageQueue.useQuery();
  const utils = trpc.useUtils();

  const updateTemplate = trpc.partnerAdmin.upsertTemplate.useMutation({
    onSuccess: () => {
      utils.partnerAdmin.templates.invalidate();
      toast.success("템플릿을 저장했습니다.");
    },
    onError: (error) => toast.error(error.message),
  });

  const updateJob = trpc.partnerAdmin.updateMessageJob.useMutation({
    onSuccess: () => {
      utils.partnerAdmin.messageQueue.invalidate();
      toast.success("발송 큐 상태를 업데이트했습니다.");
    },
    onError: (error) => toast.error(error.message),
  });

  const retryAll = () => {
    templates.refetch();
    queue.refetch();
  };

  const templateContent = templates.isLoading ? (
    <ExperienceState
      kind="loading"
      title="메시지 템플릿을 불러오고 있어요."
      description="접수 감사·리마인드·후속 안내 문구를 준비하는 중입니다."
    />
  ) : templates.isError ? (
    <ExperienceState
      kind="error"
      title="메시지 템플릿을 불러오지 못했어요."
      description="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
      actionLabel={ADMIN_STATE_TEXT.retry}
      onAction={retryAll}
    />
  ) : templates.data?.length ? (
    templates.data.map((template) => (
      <MessageTemplateCard
        key={template.id}
        template={template}
        onSave={(data) => updateTemplate.mutate(data)}
        saving={updateTemplate.isPending}
      />
    ))
  ) : (
    <ExperienceState
      kind="empty"
      title="등록된 메시지 템플릿이 없습니다."
      description="기본 템플릿을 다시 불러오거나 운영 설정을 확인해 주세요."
      actionLabel="다시 불러오기"
      onAction={() => templates.refetch()}
    />
  );

  const queueContent = queue.isLoading ? (
    <ExperienceState
      kind="loading"
      title="발송 준비 큐를 불러오고 있어요."
      description="예약된 감사·리마인드·후속 안내를 확인하는 중입니다."
    />
  ) : queue.isError ? (
    <ExperienceState
      kind="error"
      title="발송 준비 큐를 불러오지 못했어요."
      description="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
      actionLabel={ADMIN_STATE_TEXT.retry}
      onAction={() => queue.refetch()}
    />
  ) : queue.data?.length ? (
    <div className="message-queue-list">
      {sortMessageJobs(queue.data).map((job) => (
        <MessageJobCard
          key={job.id}
          job={job}
          onUpdateStatus={(data) => updateJob.mutate(data)}
          isPending={updateJob.isPending}
        />
      ))}
    </div>
  ) : (
    <ExperienceState
      kind="empty"
      title="생성된 발송 준비 항목이 없습니다."
      description="새 상담이 와도 자동으로 만들어지지 않습니다. 문자는 상담 화면에서 상담원이 직접 보냅니다."
    />
  );

  return (
    <div className="partner-screen">
      <div className="partner-heading">
        <div>
          <h1>발송 준비 목록 (자동 발송 없음)</h1>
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
            <div>
              <h2>메시지 템플릿</h2>
              <p>이름과 상담 희망 시간은 자동으로 치환됩니다.</p>
            </div>
          </div>
          {templateContent}
        </section>
        <section className="partner-section">
          <div className="partner-section-heading">
            <SendHorizontal size={18} />
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <h2>발송 준비 큐</h2>
                <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{LIST_SORT_TEXT.activeFirst}</span>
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
    <AdminShell eyebrow="PARTNERS" title="발송 준비 목록 (자동 발송 없음)">
      <AdminPartnerMessagesContent />
    </AdminShell>
  );
}

export { AdminPartnerMessagesContent as AdminPartnerMessages };
export default AdminPartnerMessagesPage;

