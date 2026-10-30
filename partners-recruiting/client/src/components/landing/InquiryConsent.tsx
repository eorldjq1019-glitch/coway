import React, { useMemo } from "react";
import { privacyConsentSections, MARKETING_CONSENT_BODY } from "@shared/privacyConsent";
import { ConsentAccordion, type ConsentItem } from "@/components/ConsentAccordion";

export interface InquiryConsentProps {
  values: { privacy: boolean; marketing: boolean };
  onChange: (key: string, val: boolean) => void;
  error?: string;
}

export const INQUIRY_CONSENT_ITEMS: ConsentItem[] = [
  {
    key: "privacy",
    required: true,
    label: "개인정보 수집 및 이용 동의",
    body: privacyConsentSections.map((s, i) => `${i + 1}. ${s.title}: ${s.content}`).join("\n"),
  },
  {
    key: "marketing",
    required: false,
    label: "광고성 정보 수신 동의",
    body: MARKETING_CONSENT_BODY,
  },
];

export function InquiryConsent({ values, onChange, error }: InquiryConsentProps) {
  const consentRecord = useMemo(() => ({
    privacy: values.privacy,
    marketing: values.marketing,
  }), [values.privacy, values.marketing]);

  return (
    <div className="q" style={{ marginBottom: 0 }}>
      <ConsentAccordion
        items={INQUIRY_CONSENT_ITEMS}
        values={consentRecord}
        onChange={onChange}
        hasError={Boolean(error && !values.privacy)}
      />
      {error && <span className="err" data-err="consent">{error}</span>}
    </div>
  );
}
