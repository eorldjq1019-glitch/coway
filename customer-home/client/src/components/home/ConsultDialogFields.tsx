import React from "react";
import { ArrowRight, Gift, PhoneCall, User } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { formatPhoneInput } from "@/lib/phone";
import type { ConsultFieldErrors } from "@/hooks/useConsultValidation";
import { PrimaryCta } from "@/components/home/ui/PrimaryCta";
import { ConsentAccordion } from "./ConsentAccordion";

export interface ConsultDialogFieldsProps {
  customerName: string;
  onCustomerNameChange: (name: string) => void;
  customerPhone: string;
  onCustomerPhoneChange: (phone: string) => void;
  referralCode: string;
  onReferralCodeChange: (code: string) => void;
  consentAgreed: boolean;
  onConsentAgreedChange: (agreed: boolean) => void;
  marketingConsent: boolean;
  onMarketingConsentChange: (marketing: boolean) => void;
  nightConsent?: boolean;
  onNightConsentChange?: (night: boolean) => void;
  isSubmitting: boolean;
  fieldErrors?: ConsultFieldErrors;
  onSubmitConsultation: (e: React.FormEvent) => void;
}

export function ConsultDialogFields({
  customerName,
  onCustomerNameChange,
  customerPhone,
  onCustomerPhoneChange,
  referralCode,
  onReferralCodeChange,
  consentAgreed,
  onConsentAgreedChange,
  marketingConsent,
  onMarketingConsentChange,
  nightConsent,
  onNightConsentChange,
  isSubmitting,
  fieldErrors,
  onSubmitConsultation,
}: ConsultDialogFieldsProps) {
  const { t } = useI18n();

  return (
    <form className="consult-form-dark" onSubmit={onSubmitConsultation}>
      {fieldErrors?.datetime && (
        <p className="consult-field-error datetime-error text-xs text-red-400 mb-2">
          {t(fieldErrors.datetime)}
        </p>
      )}

      <div className="input-group-dark">
        <label>
          <span>{t("dialog.consult.nameLabel")}</span>
          <div className="input-icon-wrap">
            <User size={15} />
            <input
              type="text"
              placeholder={t("dialog.consult.namePlaceholder")}
              required
              value={customerName}
              onChange={(e) => onCustomerNameChange(e.target.value)}
            />
          </div>
        </label>
      </div>

      <div className="input-group-dark">
        <label>
          <span>{t("dialog.consult.phoneLabel")}</span>
          <div className="input-icon-wrap">
            <PhoneCall size={15} />
            <input
              type="tel"
              placeholder={t("dialog.consult.phonePlaceholder")}
              required
              value={customerPhone}
              onChange={(e) => onCustomerPhoneChange(formatPhoneInput(e.target.value))}
            />
          </div>
        </label>
        {fieldErrors?.phone && (
          <p className="consult-field-error phone-error text-xs text-red-400 mt-1">
            {t(fieldErrors.phone)}
          </p>
        )}
      </div>

      <div className="input-group-dark">
        <label>
          <span>{t("dialog.consult.referralLabel")}</span>
          <div className="input-icon-wrap">
            <Gift size={15} />
            <input
              type="text"
              placeholder={t("dialog.consult.referralPlaceholder")}
              value={referralCode}
              onChange={(e) => onReferralCodeChange(e.target.value)}
            />
          </div>
        </label>
      </div>

      {/* 약관 동의 아코디언 (HOTFIX19-A) */}
      <ConsentAccordion
        items={[
          {
            key: "privacy",
            required: true,
            label: t("legal.consent.required"),
            body: t("legal.consent.privacy.body"),
          },
          {
            key: "marketing",
            required: false,
            label: t("legal.consent.marketing"),
            body: t("legal.consent.marketing.body"),
          },
          {
            key: "night",
            required: false,
            label: t("legal.consent.night"),
            body: t("legal.consent.night.body"),
          },
        ]}
        values={{
          privacy: consentAgreed,
          marketing: marketingConsent,
          night: Boolean(nightConsent),
        }}
        onChange={(key, checked) => {
          if (key === "privacy") onConsentAgreedChange(checked);
          else if (key === "marketing") onMarketingConsentChange(checked);
          else if (key === "night" && onNightConsentChange) onNightConsentChange(checked);
        }}
      />

      <p className="consult-governing-law">{t("legal.governingLaw")}</p>

      <PrimaryCta
        type="submit"
        className="w-full"
        disabled={isSubmitting || !consentAgreed}
        icon={<ArrowRight size={16} />}
      >
        {isSubmitting ? t("dialog.consult.submitting") : t("dialog.consult.submitBtn")}
      </PrimaryCta>
    </form>
  );
}
