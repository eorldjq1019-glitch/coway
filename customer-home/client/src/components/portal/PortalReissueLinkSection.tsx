import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { formatPhoneInput } from "@/lib/phone";
import { PhoneCall, Send, CheckCircle2 } from "lucide-react";

export function PortalReissueLinkSection() {
  const { t } = useI18n();
  const [phone, setPhone] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const reissueMut = trpc.consultationPortal.reissueLink.useMutation({
    onSettled: () => {
      setSubmitted(true);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawDigits = phone.replace(/[^0-9]/g, "");
    if (rawDigits.length < 9) return;
    reissueMut.mutate({ phone: rawDigits });
  };

  return (
    <div data-slot="portal-reissue-box" style={{ marginTop: "20px", padding: "16px", background: "rgba(255, 255, 255, 0.05)", borderRadius: "12px", border: "1px solid rgba(255, 255, 255, 0.12)" }}>
      <h3 style={{ fontSize: "14px", fontWeight: 700, marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
        <PhoneCall size={16} /> {t("portal.reissue.title", { defaultValue: "포털 링크 재발급 요청" })}
      </h3>
      <p style={{ fontSize: "12px", color: "#94a3b8", marginBottom: "12px", lineHeight: 1.5 }}>
        {t("portal.reissue.desc", { defaultValue: "상담 신청 시 입력하신 휴대폰 번호를 입력해 주세요." })}
      </p>

      {submitted ? (
        <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 12px", background: "rgba(16, 185, 129, 0.12)", border: "1px solid rgba(16, 185, 129, 0.3)", borderRadius: "8px", color: "#34d399", fontSize: "12px", fontWeight: 600 }}>
          <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
          <span>{t("portal.reissue.notice", { defaultValue: "등록된 번호라면 상담원이 새 링크를 보내드립니다" })}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <Input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
            placeholder={t("portal.reissue.phonePlaceholder", { defaultValue: "010-1234-5678" })}
            required
            disabled={reissueMut.isPending}
            style={{ flex: "1 1 180px", minWidth: "160px", background: "rgba(0, 0, 0, 0.2)", borderColor: "rgba(255, 255, 255, 0.2)", color: "#ffffff" }}
          />
          <Button
            type="submit"
            disabled={reissueMut.isPending || phone.replace(/[^0-9]/g, "").length < 9}
            style={{ fontWeight: 700 }}
          >
            <Send size={13} className="mr-1" />
            {reissueMut.isPending ? t("portal.reissue.submitting", { defaultValue: "요청 중..." }) : t("portal.reissue.btn", { defaultValue: "새 링크 요청" })}
          </Button>
        </form>
      )}
    </div>
  );
}
