import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";

export function PartnerPortalReissueForm() {
  const { t } = useI18n();
  const [phone, setPhone] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mutation = trpc.partnerPortalReissue.request.useMutation();

  const cleanPhone = phone.replace(/[^0-9]/g, "");
  const isValid = cleanPhone.length >= 8;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || mutation.isPending) return;
    setErrorMessage(null);
    try {
      await mutation.mutateAsync({ phone });
      setIsSuccess(true);
    } catch {
      setErrorMessage("요청 중 오류가 발생했습니다. 다시 시도해 주세요.");
    }
  };

  if (isSuccess) {
    return (
      <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-sm">
        {t("partnerPortal.reissue.successMsg")}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 w-full max-w-[375px] mx-auto text-left">
      <label htmlFor="reissue-phone" className="text-xs font-semibold text-slate-700">
        {t("partnerPortal.reissue.phoneLabel")}
      </label>
      <input
        id="reissue-phone"
        type="tel"
        inputMode="numeric"
        placeholder={t("partnerPortal.reissue.phonePlaceholder")}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
      {errorMessage && (
        <p className="text-xs text-rose-600 mt-1">{errorMessage}</p>
      )}
      <button
        type="submit"
        disabled={!isValid || mutation.isPending}
        className="w-full mt-1 py-2 px-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-medium rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
      >
        {mutation.isPending ? "처리 중..." : t("partnerPortal.reissue.submitBtn")}
      </button>
    </form>
  );
}
