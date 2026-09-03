import React, { useState } from "react";
import { CheckCircle2, ShieldCheck, Calendar, MapPin, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { track } from "@/lib/track";
import { useI18n } from "@/lib/i18n/useI18n";
import { trpc } from "@/lib/trpc";

interface RemoteInstallRequestProps {
  consultationId?: string;
  portalToken?: string;
  defaultAddress?: string;
  onSubmitted?: () => void;
  className?: string;
}

export function RemoteInstallRequest({
  consultationId,
  portalToken,
  defaultAddress = "",
  onSubmitted,
  className = "",
}: RemoteInstallRequestProps) {
  const { t } = useI18n();
  const [address, setAddress] = useState(defaultAddress);
  const [date1, setDate1] = useState("");
  const [date2, setDate2] = useState("");
  const [colorPref, setColorPref] = useState("화이트");
  const [paymentType, setPaymentType] = useState("card");
  const [notes, setNotes] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const utils = trpc.useUtils();
  const sendMsgMut = trpc.portalMessages.send.useMutation();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!address.trim()) return toast.error(t("remoteInstall.addressRequired"));
    if (!date1) return toast.error(t("remoteInstall.date1Required"));
    if (!portalToken) return toast.error("접근 토큰이 유효하지 않습니다.");

    const summary = `[비대면 설치 요청서]\n- 주소: ${address}\n- 1희망일: ${date1}\n- 2희망일: ${date2 || "무관"}\n- 희망 색상: ${colorPref}\n- 결제 수단: ${paymentType === "card" ? "제휴카드 할인" : "일반 자동이체"}\n- 추가 요청: ${notes || "없음"}`;

    sendMsgMut.mutate(
      {
        portalToken,
        sender: "customer",
        senderName: "고객 (비대면 설치신청)",
        text: summary,
      },
      {
        onSuccess: () => {
          setIsSuccess(true);
          track("step", "remote_request", { consultationId });
          toast.success(t("remoteInstall.successToast"));
          onSubmitted?.();
        },
      }
    );
  };

  if (isSuccess) {
    return (
      <div className={`p-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 text-center space-y-2.5 ${className}`}>
        <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
          <CheckCircle2 size={22} />
        </div>
        <h4 className="text-sm font-bold text-foreground">{t("remoteInstall.submittedTitle")}</h4>
        <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line">
          {t("remoteInstall.submittedNotice")}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={`rounded-2xl border border-border/80 bg-card p-5 space-y-3.5 ${className}`}>
      <div>
        <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <MapPin size={15} className="text-primary" />
          {t("remoteInstall.title")}
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">{t("remoteInstall.subtitle")}</p>
      </div>

      <div className="space-y-2.5 text-xs">
        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
            {t("remoteInstall.addressLabel")} *
          </label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={t("remoteInstall.addressPlaceholder")}
            className="w-full bg-background border border-input rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              {t("remoteInstall.date1Label")} *
            </label>
            <input
              type="date"
              required
              value={date1}
              onChange={(e) => setDate1(e.target.value)}
              className="w-full bg-background border border-input rounded-xl px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              {t("remoteInstall.date2Label")}
            </label>
            <input
              type="date"
              value={date2}
              onChange={(e) => setDate2(e.target.value)}
              className="w-full bg-background border border-input rounded-xl px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              {t("remoteInstall.colorLabel")}
            </label>
            <select
              value={colorPref}
              onChange={(e) => setColorPref(e.target.value)}
              className="w-full bg-background border border-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="화이트">화이트</option>
              <option value="실버/그레이">실버/그레이</option>
              <option value="베이지/오트밀">베이지/오트밀</option>
              <option value="상담 시 추천">상담 시 추천</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              {t("remoteInstall.paymentLabel")}
            </label>
            <select
              value={paymentType}
              onChange={(e) => setPaymentType(e.target.value)}
              className="w-full bg-background border border-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="card">제휴카드 청구할인</option>
              <option value="bank">은행 계좌 자동이체</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
            {t("remoteInstall.notesLabel")}
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t("remoteInstall.notesPlaceholder")}
            className="w-full bg-background border border-input rounded-xl px-3 py-2 text-xs"
          />
        </div>
      </div>

      <div className="pt-1">
        <Button
          type="submit"
          disabled={sendMsgMut.isPending}
          className="w-full h-10 text-xs font-bold gap-1.5"
        >
          <Send size={14} />
          {sendMsgMut.isPending ? t("remoteInstall.submitting") : t("remoteInstall.submit")}
        </Button>
      </div>

      {/* 허위 약속 금지 준수 고지 */}
      <div className="flex items-start gap-1.5 text-[10px] text-muted-foreground/80 bg-muted/30 p-2.5 rounded-xl leading-relaxed">
        <ShieldCheck size={14} className="text-primary flex-shrink-0 mt-0.5" />
        <span>{t("remoteInstall.contractNotice")}</span>
      </div>
    </form>
  );
}

export default RemoteInstallRequest;
