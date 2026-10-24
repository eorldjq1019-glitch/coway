import React, { useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, ChevronLeft } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId, isReferralVerified } from "@/lib/attribution";
import { getConsultationProgress, validateConsultationForm, formatKoreanMobilePhone, type ConsultationFormErrors, type ConsultationFormValues } from "@/lib/consultationForm";
import { ConsentAccordion, type ConsentItem } from "@/components/ConsentAccordion";
import { TextSizeControl } from "@/components/TextSizeControl";
import { SiteFooter } from "@/components/SiteFooter";
import { track as trackEvent } from "@/lib/track";
import { gaLead } from "@/lib/ga4";
import { PRIVACY_CONSENT_VERSION, privacyConsentSections, MARKETING_CONSENT_BODY } from "@shared/privacyConsent";
import { fieldErrorsFromServer } from "@/lib/applyFieldErrors";
import { ApplyDayLockNotice, isDayLocked, KST_WEEKDAY_SHORT } from "./ApplyDayLockNotice";
import { OPERATING_NOTICE } from "@shared/operatingHours";
import { timeOptions, weekdayOptions, sanitizePreferenceDraft } from "./ApplyTimeOptions";

const contactMethodOptions = [
  { value: "전화", caption: "전화로 안내받기" }, { value: "문자 메시지", caption: "문자로 안내받기" }, { value: "카카오톡", caption: "카카오톡으로 안내받기" },
] as const;
const draftKey = "coway-partners-apply-preferences";
type ContactMethod = (typeof contactMethodOptions)[number]["value"];
type PreferenceDraft = { preferredTime?: string; preferredTimeSlot?: string; preferredContactMethod?: ContactMethod; preferredDays?: string[] };

const FORM_FIELD_NAMES: readonly (keyof ConsultationFormValues)[] = ["name", "phone", "preferredTime", "preferredTimeSlot", "preferredContactMethod", "consent"];

const consentItems: ConsentItem[] = [
  { key: "privacy", required: true, label: "개인정보 수집 및 이용 동의", body: privacyConsentSections.map((s, i) => `${i + 1}. ${s.title}: ${s.content}`).join("\n") },
  { key: "marketing", required: false, label: "광고성 정보 수신 동의", body: MARKETING_CONSENT_BODY },
];

function getPreferenceDraft(): PreferenceDraft {
  try { return sanitizePreferenceDraft(JSON.parse(window?.localStorage?.getItem?.(draftKey) || window?.sessionStorage?.getItem?.(draftKey) || "{}")); } catch { return {}; }
}

export default function Apply() {
  const [, setLocation] = useLocation();
  const attribution = useMemo(() => getAttribution(), []), visitorId = useMemo(() => getVisitorId(), []);
  const [savedPreferences] = useState<PreferenceDraft>(getPreferenceDraft);
  const [name, setName] = useState(""), [phone, setPhone] = useState("");
  const [preferredTime, setPreferredTime] = useState(savedPreferences.preferredTime || "");
  const [preferredTimeSlot, setPreferredTimeSlot] = useState(savedPreferences.preferredTimeSlot || "");
  const [preferredContactMethod, setPreferredContactMethod] = useState<ContactMethod | "">(savedPreferences.preferredContactMethod || "");
  const [preferredDays, setPreferredDays] = useState<string[]>(savedPreferences.preferredDays || []);
  const [consentValues, setConsentValues] = useState<Record<string, boolean>>({ privacy: false, marketing: false });
  const [website, setWebsite] = useState(""), [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<ConsultationFormErrors>({});
  const [hasTrackedFormStart, setHasTrackedFormStart] = useState(false);
  const { mutate: track } = trpc.public.track.useMutation();
  const configQuery = trpc.public.config?.useQuery ? trpc.public.config.useQuery() : { data: null };
  const configData = configQuery.data;
  const isLocked = isDayLocked(configData?.applyLockedWeekdays);
  const lockedDayStrings = useMemo(() => {
    const list = configData?.applyLockedWeekdays;
    if (!Array.isArray(list)) return [];
    return list.map((d) => KST_WEEKDAY_SHORT[d]).filter(Boolean);
  }, [configData?.applyLockedWeekdays]);

  useEffect(() => {
    if (lockedDayStrings.length > 0) {
      setPreferredDays((current) => {
        const filtered = current.filter((d) => !lockedDayStrings.includes(d));
        return filtered.length !== current.length ? filtered : current;
      });
    }
  }, [lockedDayStrings]);
  const values = { name, phone, preferredTime, preferredTimeSlot, preferredContactMethod, consent: consentValues.privacy };
  const progress = getConsultationProgress(values);
  const submit = trpc.public.submitConsultation.useMutation({
    onSuccess: (result) => {
      gaLead();
      trackEvent("apply_submit", "apply");
      try { window?.localStorage?.removeItem?.(draftKey); window?.sessionStorage?.removeItem?.(draftKey); } catch {}
      setIdempotencyKey(crypto.randomUUID());
      if ("isExisting" in result && result.isExisting) { setLocation("/apply/complete?state=existing"); return; }
      const query = new URLSearchParams({ token: result.completionToken || "", customer: result.customerToken || "" });
      setLocation(`/apply/complete?${query.toString()}`);
    },
    onError: (error) => {
      const serverErrors = fieldErrorsFromServer((error.data as { invalidFields?: unknown } | undefined)?.invalidFields, FORM_FIELD_NAMES);
      if (Object.keys(serverErrors).length > 0) { setErrors(serverErrors); focusFirstError(serverErrors); }
      else { toast.error(error.message || "신청을 접수하지 못했습니다. 잠시 후 다시 시도해 주세요."); }
    },
  });

  useEffect(() => {
    try {
      const draft = JSON.stringify({ preferredTime, preferredTimeSlot, preferredContactMethod, preferredDays });
      window?.localStorage?.setItem?.(draftKey, draft);
      window?.sessionStorage?.setItem?.(draftKey, draft);
    } catch {}
  }, [preferredTime, preferredTimeSlot, preferredContactMethod, preferredDays]);

  const validateField = (field: keyof typeof values) => {
    const nextErrors = validateConsultationForm(values);
    setErrors((current) => ({ ...current, [field]: nextErrors[field] }));
  };

  const focusFirstError = (validationErrors: ConsultationFormErrors) => {
    const firstField = FORM_FIELD_NAMES.find((f) => Boolean(validationErrors[f]));
    if (!firstField) return;
    const targetMap: Record<string, string> = { name: "apply-name-input", phone: "apply-phone-input", preferredTime: "apply-time-select", preferredTimeSlot: "apply-timeslot-select" };
    const el = targetMap[firstField] ? document.getElementById(targetMap[firstField]) : firstField === "preferredContactMethod" ? document.querySelector<HTMLElement>(".contact-method-options input") : document.querySelector<HTMLElement>(".consent-accordion input");
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.focus(); }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors = validateConsultationForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      focusFirstError(nextErrors);
      toast.error("필수 입력 항목을 다시 확인해 주세요.");
      return;
    }
    submit.mutate({
      name: name.trim(), phone, preferredTime, preferredTimeSlot,
      preferredContactMethod: preferredContactMethod as ContactMethod,
      preferredDays: preferredDays.join(", ") || undefined, consent: true,
      consentVersion: PRIVACY_CONSENT_VERSION, marketingConsent: Boolean(consentValues.marketing),
      website: website || undefined, idempotencyKey, ...attribution,
    });
  };

  const trackFormStart = () => {
    if (hasTrackedFormStart) return;
    setHasTrackedFormStart(true);
    track({ eventType: "form_started", path: "/apply", visitorId, ...attribution });
    trackEvent("apply_start", "apply");
  };

  const fieldError = (field: keyof ConsultationFormErrors) => errors[field] ? <small className="field-error" id={`${field}-error`} role="alert">{errors[field]}</small> : null;

  return (
    <div className="apply-page">
      <header className="apply-header">
        <button type="button" onClick={() => setLocation("/")} aria-label="소개 페이지로 돌아가기"><ChevronLeft size={20} /></button>
        <span className="coway-logo"><img src="/brand/coway-logo-circle-64.webp" alt="코웨이" className="coway-logo-mark" width={24} height={24} /><small>공식대리점</small></span>
        <TextSizeControl />
      </header>
      <main className="apply-main">
        <p className="apply-eyebrow">세컨드잡 상담 신청</p>
        <h1>새로운 가능성,<br /><strong>가볍게 상담부터</strong> 시작하세요.</h1>
        <p className="apply-lead">희망 시간에 맞춰 담당자가 연락드리고, 공식대리점 활동 흐름을 안내해 드립니다.</p>
        <p className="apply-lead">상담 신청은 무료이고, 신청한다고 가입·결제가 되지 않아요. 담당자가 하는 일과 수수료를 먼저 설명해 드려요.</p>
        <p className="apply-operating-notice text-xs text-muted-foreground mt-2">{OPERATING_NOTICE}</p>
        <div className="apply-progress" aria-label={`상담 신청 입력 진행도 ${progress.percent}%`}>
          <div><span>상담 신청 준비</span><strong>{progress.completed}/{progress.total}</strong></div>
          <div className="apply-progress-track"><i style={{ width: `${progress.percent}%` }} /></div>
          <p>연락 정보와 상담 선호를 채우면 바로 신청할 수 있어요.</p>
        </div>
        <ApplyDayLockNotice lockedWeekdays={configData?.applyLockedWeekdays} />
        <form onSubmit={onSubmit} onFocusCapture={trackFormStart} className="consult-form" noValidate aria-busy={submit.isPending}>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" style={{ display: "none" }} aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} />
          <label><span>이름</span><input id="apply-name-input" value={name} onChange={(event) => setName(event.target.value)} onBlur={() => validateField("name")} placeholder="이름을 입력해 주세요" minLength={2} maxLength={40} autoComplete="name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined} required />{fieldError("name")}</label>
          <label><span>연락처</span><input id="apply-phone-input" value={phone} onChange={(event) => setPhone(formatKoreanMobilePhone(event.target.value))} onBlur={() => validateField("phone")} placeholder="010-0000-0000" inputMode="tel" autoComplete="tel" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : undefined} required />{fieldError("phone")}</label>
          <label><span>상담 희망 시간</span><select id="apply-time-select" value={preferredTime} onChange={(event) => { setPreferredTime(event.target.value); setPreferredTimeSlot(""); setErrors((current) => ({ ...current, preferredTime: undefined, preferredTimeSlot: undefined })); }} onBlur={() => validateField("preferredTime")} aria-invalid={Boolean(errors.preferredTime)} aria-describedby={errors.preferredTime ? "preferredTime-error" : undefined} required><option value="" disabled>상담 가능 시간을 선택해 주세요</option>{timeOptions.map((time) => <option key={time.label} value={time.label}>{time.label}</option>)}</select>{fieldError("preferredTime")}</label>
          <label><span>세부 상담 시간대</span><select id="apply-timeslot-select" value={preferredTimeSlot} onChange={(event) => { setPreferredTimeSlot(event.target.value); setErrors((current) => ({ ...current, preferredTimeSlot: undefined })); }} onBlur={() => validateField("preferredTimeSlot")} disabled={!preferredTime} aria-invalid={Boolean(errors.preferredTimeSlot)} aria-describedby={errors.preferredTimeSlot ? "preferredTimeSlot-error" : undefined} required><option value="" disabled>{preferredTime ? "희망 시간대를 선택해 주세요" : "상담 희망 시간을 먼저 선택해 주세요"}</option>{timeOptions.find((time) => time.label === preferredTime)?.slots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}</select>{fieldError("preferredTimeSlot")}</label>
          <fieldset className="weekday-field"><legend>상담 가능 요일 <small>(선택)</small></legend><p>가능한 요일을 선택하면 상담 일정 조율에 참고합니다.</p><div>{weekdayOptions.map((day) => {
            const isDayDisabled = lockedDayStrings.includes(day);
            return (
              <label key={day} className={`${preferredDays.includes(day) ? "selected" : ""} ${isDayDisabled ? "opacity-50 cursor-not-allowed text-muted-foreground" : ""}`}>
                <input
                  type="checkbox"
                  checked={preferredDays.includes(day)}
                  disabled={isDayDisabled}
                  onChange={() => setPreferredDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day])}
                />
                {day}{isDayDisabled && <span className="text-xs ml-1">(신청 불가)</span>}
              </label>
            );
          })}</div></fieldset>
          <fieldset className="contact-method-field" aria-describedby={errors.preferredContactMethod ? "preferredContactMethod-error" : undefined}><legend>선호 연락 방법</legend><p>상담 전담자가 안내를 드릴 방법을 선택해 주세요.</p><div className="contact-method-options">{contactMethodOptions.map((method) => <label key={method.value} className={`contact-method-option ${preferredContactMethod === method.value ? "selected" : ""}`}><input type="radio" name="preferredContactMethod" value={method.value} checked={preferredContactMethod === method.value} onChange={() => { setPreferredContactMethod(method.value); setErrors((current) => ({ ...current, preferredContactMethod: undefined })); }} required /><strong>{method.value}</strong><small>{method.caption}</small></label>)}</div>{fieldError("preferredContactMethod")}</fieldset>
          {attribution.referralCode && isReferralVerified() && <div className="referral-note"><Check size={15} /> 추천 코드 <strong>{attribution.referralCode}</strong>가 적용되었어요.</div>}
          <div className="mt-5">
            <ConsentAccordion
              items={consentItems}
              values={consentValues}
              defaultOpen={false}
              onChange={(key, val) => {
                setConsentValues((prev) => ({ ...prev, [key]: val }));
                if (key === "privacy" && val) setErrors((current) => ({ ...current, consent: undefined }));
              }}
              hasError={Boolean(errors.consent)}
            />
            {fieldError("consent")}
          </div>
          <button className="apply-submit rainbow-outline" type="submit" disabled={submit.isPending || !consentValues.privacy || isLocked}>{submit.isPending ? "신청 정보를 전송하고 있어요" : "상담 신청하기"}</button>
        </form>
        <button type="button" className="apply-back" onClick={() => setLocation("/")}>소개 페이지로 돌아가기</button>
        <SiteFooter />
      </main>
    </div>
  );
}
