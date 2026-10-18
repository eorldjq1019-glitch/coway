import React, { useState, useEffect } from "react";
import { Send, Copy, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { fmtKst, fmtRelativeKst } from "@/lib/adminDate";
import { useMessageKey } from "../portal/useMessageKey";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";

interface LeadMessagesPanelProps {
  consultationId: string;
  customerName?: string;
  customerPhone?: string;
}

const DEFAULT_TEMPLATES = [
  "안녕하세요 고객님, 요청하신 설치 일정과 모델 사양을 검토 후 확정 안내드립니다.",
  "비대면 설치 요청서가 정상 접수되었습니다. 코웨이 본사 해피콜 전 추가 확인사항 남겨드립니다.",
  "선택하신 제휴카드 할인 혜택 및 자동이체 절차에 대해 안내드립니다.",
  "문의하신 제품은 현재 즉시 설치 가능하며, 기사님 배정 후 추가 문자 안내가 발송됩니다.",
];

export function LeadMessagesPanel({
  consultationId,
  customerName = "고객",
}: LeadMessagesPanelProps) {
  const [replyText, setReplyText] = useState("");
  const [copiedSms, setCopiedSms] = useState(false);
  const messageKey = useMessageKey();

  const utils = trpc.useUtils();
  const listQuery = trpc.portalMessages.listByConsultationId.useQuery(
    { consultationId },
    {
      refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.PORTAL_MESSAGES),
      refetchIntervalInBackground: false,
    }
  );

  const markReadMut = trpc.portalMessages.markReadByConsultationId.useMutation();
  const sendMut = trpc.portalMessages.sendByConsultationId.useMutation({
    onSuccess: () => {
      messageKey.reset();
      setReplyText("");
      utils.portalMessages.listByConsultationId.invalidate({ consultationId });
      toast.success("고객 포털에 답변이 등록되었습니다.");
    },
    onError: (err) => toast.error(err.message || "답변 전송 실패"),
  });

  const reissueQuery = trpc.consultationPortal.getReissueStatus.useQuery(
    { consultationId },
    {
      refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.PORTAL_REISSUE),
      refetchIntervalInBackground: false,
    }
  );
  const confirmReissueMut = trpc.consultationPortal.confirmReissue.useMutation({
    onSuccess: (res) => {
      const link = `${window.location.origin}/my-consultation/${res.portalToken}`;
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        navigator.clipboard.writeText(link).catch(() => {});
      }
      utils.consultationPortal.getReissueStatus.invalidate({ consultationId });
      toast.success("새 포털 링크가 복사되었습니다. (이전 링크 무효화 완료)");
    },
    onError: (err) => toast.error(err.message || "링크 복사 처리 실패"),
  });

  const messages = listQuery.data || [];

  useEffect(() => {
    if (messages.some((m) => m.sender === "customer" && !m.read)) {
      markReadMut.mutate({ consultationId, reader: "agent" });
    }
  }, [messages, consultationId]);

  const handleCopySmsNotice = () => {
    const text = `[코웨이] 안녕하세요 ${customerName}님, 문의하신 사항에 대해 전용 상담 포털에 답변을 등록해 드렸습니다. 포털에서 확인 부탁드립니다.`;
    navigator.clipboard.writeText(text);
    setCopiedSms(true);
    toast.success("고객 안내 문자 문구가 복사되었습니다.");
    setTimeout(() => setCopiedSms(false), 2000);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed) return;
    const clientMessageId = messageKey.keyFor(trimmed);
    sendMut.mutate({
      consultationId,
      sender: "agent",
      senderName: "담당 플래너",
      text: trimmed,
      clientMessageId,
    });
  };

  return (
    <div className="space-y-3 text-xs">
      {reissueQuery.data?.hasReissueRequest && (
        <div className="flex items-center justify-between gap-2 p-2.5 bg-[var(--admin-warning-soft)] border border-[var(--admin-warning-border)] rounded-lg">
          <div className="flex items-center gap-1.5 font-medium text-[var(--admin-warning-text)]">
            <span className="px-1.5 py-0.5 rounded bg-[var(--admin-warning-border)] text-[var(--admin-warning-text)] text-[11px] font-bold">재발급 요청</span>
            <span>고객 포털 링크 재발급 대기 중</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-6 text-[11px] px-2 border-[var(--admin-warning-border)] text-[var(--admin-warning-text)] hover:bg-[var(--admin-warning-soft)]"
            disabled={confirmReissueMut.isPending}
            onClick={() => confirmReissueMut.mutate({ consultationId })}
          >
            <Copy size={11} className="mr-1" /> 새 링크 복사
          </Button>
        </div>
      )}

      {/* 메시지 히스토리 */}
      <div className="h-44 overflow-y-auto space-y-2 p-2.5 bg-[var(--admin-card)] border border-[var(--admin-card-border)] rounded-xl">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[var(--admin-text-muted)]">
            고객과 주고받은 포털 메시지가 없습니다.
          </div>
        ) : (
          messages.map((m) => {
            const isAgent = m.sender === "agent";
            return (
              <div key={m.id} className={`flex flex-col ${isAgent ? "items-end" : "items-start"}`}>
                <div className="text-[10px] text-[var(--admin-text-muted)] mb-0.5">
                  {isAgent ? "담당 플래너 (나)" : `${customerName} 고객`} • {fmtRelativeKst(m.createdAt)}
                </div>
                <div className={`max-w-[85%] rounded-xl px-3 py-1.5 leading-relaxed whitespace-pre-wrap ${
                  isAgent ? "bg-[var(--admin-accent)] text-[var(--admin-on-accent)]" : "bg-[var(--admin-card)] text-[var(--admin-text-main)] border border-[var(--admin-card-border)]"
                }`}>
                  {m.text}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 템플릿 답변 빠른 선택 */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <Sparkles size={13} className="text-[var(--admin-warning-text)] flex-shrink-0" />
        <span className="text-[10px] text-[var(--admin-text-muted)] flex-shrink-0">템플릿:</span>
        {DEFAULT_TEMPLATES.map((tmpl, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setReplyText(tmpl)}
            className="text-[10px] px-2 py-0.5 bg-[var(--admin-card)] hover:bg-[var(--admin-accent-glow)] border border-[var(--admin-card-border)] rounded text-[var(--admin-text-muted)] whitespace-nowrap"
          >
            {tmpl.slice(0, 16)}...
          </button>
        ))}
      </div>

      {/* 답장 작성 폼 */}
      <form onSubmit={handleSend} className="space-y-1.5">
        <div className="flex gap-2">
          <textarea
            rows={2}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            maxLength={1000}
            placeholder="포털에 등록할 답변을 작성하세요..."
            className="flex-1 bg-[var(--admin-card)] border border-[var(--admin-card-border)] rounded-lg p-2 text-xs text-[var(--admin-text-main)] focus:outline-none focus:border-[var(--admin-accent)]"
          />
          <Button type="submit" disabled={!replyText.trim() || sendMut.isPending} className="h-auto px-4 bg-[var(--admin-accent)] hover:opacity-90 text-[var(--admin-on-accent)] text-xs">
            <Send size={13} className="mr-1" /> 등록
          </Button>
        </div>
      </form>

      {/* 문자 알림 직접 발송 지원 박스 */}
      <div className="flex items-center justify-between p-2.5 bg-[var(--admin-accent-glow)] border border-[var(--admin-card-border)] rounded-lg text-[11px] text-[var(--admin-text-main)]">
        <span>고객 안내 문자 문구:</span>
        <Button size="sm" variant="outline" onClick={handleCopySmsNotice} className="h-6 text-[10px] px-2 border-[var(--admin-card-border)] text-[var(--admin-accent-text)] hover:bg-[var(--admin-accent-glow)]">
          {copiedSms ? <Check size={11} className="mr-1 text-[var(--admin-success-text)]" /> : <Copy size={11} className="mr-1" />} 문구 복사
        </Button>
      </div>
    </div>
  );
}

export default LeadMessagesPanel;
