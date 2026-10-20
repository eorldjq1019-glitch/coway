import React, { useState, useEffect, useRef } from "react";
import { MessageSquare, Send, User, ShieldCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { track } from "@/lib/track";
import { useI18n } from "@/lib/i18n/useI18n";
import { onDemandRefetch, CUSTOMER_STALE_TIMES } from "@/lib/customerRefetch";
import { useMessageKey } from "./useMessageKey";

interface PortalMessagesProps {
  consultationId?: string;
  portalToken?: string;
  customerName?: string;
  className?: string;
}

export function PortalMessages({
  consultationId,
  portalToken,
  customerName = "고객",
  className = "",
}: PortalMessagesProps) {
  const { t } = useI18n();
  const [inputText, setInputText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageKey = useMessageKey();

  const utils = trpc.useUtils();
  const listQuery = trpc.portalMessages.list.useQuery(
    { portalToken: portalToken || "" },
    { enabled: Boolean(portalToken), ...onDemandRefetch(CUSTOMER_STALE_TIMES.PORTAL_MESSAGES) }
  );

  const markReadMut = trpc.portalMessages.markRead.useMutation();
  const sendMut = trpc.portalMessages.send.useMutation({
    onSuccess: () => {
      messageKey.reset();
      setInputText("");
      utils.portalMessages.list.invalidate({ portalToken: portalToken || "" });
      track("step", "portal_message", { who: "customer" });
      toast.success(t("portalMsg.sendSuccess"));
    },
    onError: (err) => {
      toast.error(err.message || t("portalMsg.sendError"));
    },
  });

  const messages = listQuery.data || [];

  useEffect(() => {
    if (portalToken && messages.some((m) => m.sender === "agent" && !m.read)) {
      markReadMut.mutate({ portalToken, reader: "customer" });
    }
  }, [messages, portalToken]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !portalToken) return;
    const clientMessageId = messageKey.keyFor(trimmed);
    sendMut.mutate({
      portalToken,
      text: trimmed,
      clientMessageId,
    });
  };

  return (
    <div className={`rounded-2xl border border-border/80 bg-card p-4 flex flex-col space-y-3 ${className}`}>
      <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
        <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5">
          <MessageSquare size={14} className="text-primary" />
          {t("portalMsg.title")}
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground hidden sm:inline">
            {t("portalMsg.asyncNotice")}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => listQuery.refetch()}
            disabled={listQuery.isFetching}
            className="h-7 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
          >
            <RefreshCw size={12} className={listQuery.isFetching ? "animate-spin" : ""} />
            {t("reports.refresh")}
          </Button>
        </div>
      </div>

      {/* 메시지 리스트 */}
      <div className="h-64 overflow-y-auto space-y-2.5 p-2 bg-muted/20 rounded-xl">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4 text-muted-foreground text-xs space-y-1">
            <p className="font-medium">{t("portalMsg.emptyTitle")}</p>
            <p className="text-[11px] text-muted-foreground/70">{t("portalMsg.emptyDesc")}</p>
          </div>
        ) : (
          messages.map((m) => {
            const isMe = m.sender === "customer";
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
              >
                <div className="flex items-center gap-1 mb-1 text-[11px] text-muted-foreground">
                  <span>{isMe ? customerName : `${m.senderName || "코웨이 플래너"}`}</span>
                  <span>•</span>
                  <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    isMe
                      ? "bg-primary text-primary-foreground rounded-br-none"
                      : "bg-muted border border-border/60 text-foreground rounded-bl-none"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 전송 입력 폼 */}
      <form onSubmit={handleSend} className="space-y-1.5 pt-1">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            maxLength={1000}
            placeholder={t("portalMsg.inputPlaceholder")}
            className="flex-1 bg-background border border-input rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <Button
            type="submit"
            size="sm"
            disabled={!inputText.trim() || sendMut.isPending}
            className="h-9 px-3 gap-1 text-xs"
          >
            <Send size={13} />
            {t("portalMsg.send")}
          </Button>
        </div>
        <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
          <span>{t("portalMsg.charLimitNote")}</span>
          <span>{inputText.length}/1000자</span>
        </div>
      </form>
    </div>
  );
}

export default PortalMessages;
