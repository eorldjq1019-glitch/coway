import React, { useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Bot, Copy, Check, MessageSquare, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface LeadInboxPanelProps {
  lead: {
    id: string;
    name: string;
    phone: string;
    source?: string | null;
    status?: string;
    leadStage?: string;
    confirmationToken?: string;
    agent?: { name: string; version?: string; contact?: string } | null;
    createdAt?: any;
  };
  onClose?: () => void;
}

export const LeadInboxPanel: React.FC<LeadInboxPanelProps> = ({ lead }) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const isAgent = lead.source === "agent";
  const isPendingConfirmation = lead.status === "agent_pending_confirmation";
  const isConfirmed = lead.status === "confirmed";
  const isExpired = lead.status === "expired";

  const confirmUrl = lead.confirmationToken
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/confirm/${encodeURIComponent(lead.confirmationToken)}`
    : "";
  const smsText = `[코웨이 공식대리점] ${lead.name}님, AI 에이전트를 통한 상담 접수 확인 요청입니다. 아래 링크를 눌러 접수를 확정해 주세요:\n${confirmUrl}`;

  const handleCopy = () => {
    if (!confirmUrl) return;
    navigator.clipboard.writeText(smsText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isAgent) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 border border-purple-500/30 px-2 py-0.5 text-[11px] font-semibold text-purple-300">
            <Bot className="w-3 h-3" />
            <span>{t("agent.badge") || "AI 에이전트"}</span>
          </span>

          {isPendingConfirmation && (
            <span className="rounded-md bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-[11px] font-medium text-amber-300">
              {t("agent.pendingConfirmation") || "대리 접수 대기"}
            </span>
          )}
          {isConfirmed && (
            <span className="rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
              {t("agent.confirmed") || "대리 접수 확정"}
            </span>
          )}
          {isExpired && (
            <span className="rounded-md bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 text-[11px] font-medium text-rose-300">
              {t("agent.expired") || "대리 접수 만료"}
            </span>
          )}
        </div>
        {lead.agent?.name && (
          <span className="text-[11px] text-slate-500 font-mono">
            {lead.agent.name}{lead.agent.version ? ` v${lead.agent.version}` : ""}
          </span>
        )}
      </div>

      {isPendingConfirmation && lead.confirmationToken && (
        <div className="mt-1 flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowModal(true)}
            className="h-7 text-xs border-amber-500/30 text-amber-300 hover:bg-amber-500/10 flex items-center gap-1"
          >
            <MessageSquare className="w-3 h-3" />
            <span>{t("agent.createConfirmSms") || "확인 문자 문구 생성"}</span>
          </Button>
          <a
            href={`/confirm/${encodeURIComponent(lead.confirmationToken)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-slate-200 inline-flex items-center gap-0.5 text-[11px]"
          >
            <span>미리보기</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-w-sm w-full rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-100 mb-2">
              {t("agent.confirmSmsTitle") || "고객 확인 안내 문자"}
            </h3>
            <p className="text-[11px] text-slate-400 mb-3">
              아래 문구를 복사하여 고객 휴대전화 번호({lead.phone})로 전송하세요.
            </p>
            <textarea
              readOnly
              value={smsText}
              rows={4}
              className="w-full rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-xs text-slate-200 font-mono mb-4 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setShowModal(false)} className="text-xs">
                닫기
              </Button>
              <Button size="sm" onClick={handleCopy} className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? "복사됨" : "문구 복사"}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeadInboxPanel;
