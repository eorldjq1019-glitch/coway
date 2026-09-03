import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, ChevronLeft, ShieldCheck } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import { getConsultationProgress, validateConsultationForm, formatKoreanMobilePhone, type ConsultationFormErrors } from "@/lib/consultationForm";
import { privacyConsentSections, resolveConsentToggle } from "@/lib/privacyConsent";
import { PrivacyConsentDialog } from "@/components/PrivacyConsentDialog";
import { TextSizeControl } from "@/components/TextSizeControl";

const timeOptions = [
  { label: "오전 9시~12시", slots: ["오전 9시~10시", "오전 10시~11시", "오전 11시~12시"] },
  { label: "오후 12시~3시", slots: ["오후 12시~1시", "오후 1시~2시", "오후 2시~3시"] },
  { label: "오후 3시~6시", slots: ["오후 3시~4시", "오후 4시~5시", "오후 5시~6시"] },
  { label: "오후 6시 이후", slots: ["오후 6시~7시", "오후 7시~8시", "오후 8시 이후"] },
  { label: "상담 가능 시간 별도 협의", slots: ["평일 저녁", "주말 오전", "주말 오후", "시간 조율 희망"] },
] as const;
const contactMethodOptions = [
  { value: "전화", caption: "전화로 안내받기" }, { value: "문자 메시지", caption: "문자로 안내받기" }, { value: "카카오톡", caption: "카카오톡으로 안내받기" },
] as const;
const weekdayOptions = ["월", "화", "수", "목", "금", "토", "일"] as const;
const draftKey = "coway-partners-apply-preferences";
type ContactMethod = (typeof contactMethodOptions)[number]["value"];
type PreferenceDraft = { preferredTime?: string; preferredTimeSlot?: string; preferredContactMethod?: ContactMethod; preferredDays?: string[] };

function getPreferenceDraft(): PreferenceDraft {
  try {
    return JSON.parse(window.localStorage.getItem(draftKey) || window.sessionStorage.getItem(draftKey) || "{}");
  } catch {
    return {};
  }
}

export default function Apply() {
  const [, setLocation] = useLocation();
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);
  const [savedPreferences] = useState<PreferenceDraft>(getPreferenceDraft);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredTime, setPreferredTime] = useState(savedPreferences.preferredTime || "");
  const [preferredTimeSlot, setPreferredTimeSlot] = useState(savedPreferences.preferredTimeSlot || "");
  const [preferredContactMethod, setPreferredContactMethod] = useState<ContactMethod | "">(savedPreferences.preferredContactMethod || "");
  const [preferredDays, setPreferredDays] = useState<string[]>(savedPreferences.preferredDays || []);
  const [consent, setConsent] = useState(false);
  const privacyConsent = consent; // M14 개인정보 처리 서약 동의 플래그
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<ConsultationFormErrors>({});
  const [privacyDialogOpen, setPrivacyDialogOpen] = useState(() => new URLSearchParams(window.location.search).get("privacy") === "open");
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [hasTrackedFormStart, setHasTrackedFormStart] = useState(false);
  const { mutate: track } = trpc.public.track.useMutation();
  const values = { name, phone, preferredTime, preferredTimeSlot, preferredContactMethod, consent };
  const progress = getConsultationProgress(values);
  const submit = trpc.public.submitConsultation.useMutation({
    onSuccess: (result) => {
      window.localStorage.removeItem(draftKey);
      window.sessionStorage.removeItem(draftKey);
      setIdempotencyKey(crypto.randomUUID());
      const query = new URLSearchParams({ token: result.completionToken || "", customer: result.customerToken || "" });
      setLocation(`/apply/complete?${query.toString()}`);
    },
    onError: (error) => toast.error(error.message || "신청을 접수하지 못했습니다. 잠시 후 다시 시도해 주세요."),
  });

  useEffect(() => {
    const draft = JSON.stringify({ preferredTime, preferredTimeSlot, preferredContactMethod, preferredDays });
    window.localStorage.setItem(draftKey, draft);
    window.sessionStorage.setItem(draftKey, draft);
  }, [preferredTime, preferredTimeSlot, preferredContactMethod, preferredDays]);

  const validateField = (field: keyof typeof values) => {
    const nextErrors = validateConsultationForm(values);
    setErrors((current) => ({ ...current, [field]: nextErrors[field] }));
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors = validateConsultationForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) { toast.error("필수 입력 항목을 다시 확인해 주세요."); return; }
    submit.mutate({ name: name.trim(), phone, preferredTime, preferredTimeSlot, preferredContactMethod: preferredContactMethod as ContactMethod, preferredDays: preferredDays.join(", ") || undefined, consent: true, idempotencyKey, ...attribution });
  };
  const trackFormStart = () => {
    if (hasTrackedFormStart) return;
    setHasTrackedFormStart(true);
    track({ eventType: "form_started", path: "/apply", visitorId, ...attribution });
  };
  const requestConsentChange = (checked: boolean) => {
    const next = resolveConsentToggle(privacyAcknowledged, checked);
    if (next.shouldOpenPrivacy) setPrivacyDialogOpen(true);
    setConsent(next.consent);
    setErrors((current) => ({ ...current, consent: undefined }));
  };
  const acceptPrivacy = () => { setPrivacyAcknowledged(true); setConsent(true); setErrors((current) => ({ ...current, consent: undefined })); setPrivacyDialogOpen(false); };
  const fieldError = (field: keyof ConsultationFormErrors) => errors[field] ? <small className="field-error" id={`${field}-error`} role="alert">{errors[field]}</small> : null;

  return <div className="apply-page">
    <header className="apply-header"><button type="button" onClick={() => setLocation("/")} aria-label="소개 페이지로 돌아가기"><ChevronLeft size={20} /></button><span className="coway-logo"><img src="/manus-storage/rental-guide-logo.webp" alt="코웨이" className="coway-logo-mark" /><small>파트너스</small></span><TextSizeControl /></header>
    <main className="apply-main">
      <p className="apply-eyebrow">PARTNERS CONSULTATION</p><h1>새로운 가능성,<br /><strong>가볍게 상담부터</strong> 시작하세요.</h1><p className="apply-lead">희망 시간에 맞춰 담당자가 연락드리고, 파트너스 활동 흐름을 안내해 드립니다.</p>
      <div className="apply-progress" aria-label={`상담 신청 입력 진행도 ${progress.percent}%`}><div><span>상담 신청 준비</span><strong>{progress.completed}/{progress.total}</strong></div><div className="apply-progress-track"><i style={{ width: `${progress.percent}%` }} /></div><p>연락 정보와 상담 선호를 채우면 바로 신청할 수 있어요.</p></div>
      <form onSubmit={onSubmit} onFocusCapture={trackFormStart} className="consult-form" noValidate aria-busy={submit.isPending}>
        <label><span>이름</span><input value={name} onChange={(event) => { setName(event.target.value); }} onBlur={() => validateField("name")} placeholder="이름을 입력해 주세요" minLength={2} maxLength={40} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined} required />{fieldError("name")}</label>
        <label><span>연락처</span><input value={phone} onChange={(event) => setPhone(formatKoreanMobilePhone(event.target.value))} onBlur={() => validateField("phone")} placeholder="010-0000-0000" inputMode="tel" autoComplete="tel" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : undefined} required />{fieldError("phone")}</label>
        <label><span>상담 희망 시간</span><select value={preferredTime} onChange={(event) => { setPreferredTime(event.target.value); setPreferredTimeSlot(""); setErrors((current) => ({ ...current, preferredTime: undefined, preferredTimeSlot: undefined })); }} onBlur={() => validateField("preferredTime")} aria-invalid={Boolean(errors.preferredTime)} aria-describedby={errors.preferredTime ? "preferredTime-error" : undefined} required><option value="" disabled>상담 가능 시간을 선택해 주세요</option>{timeOptions.map((time) => <option key={time.label} value={time.label}>{time.label}</option>)}</select>{fieldError("preferredTime")}</label>
        <label><span>세부 상담 시간대</span><select value={preferredTimeSlot} onChange={(event) => { setPreferredTimeSlot(event.target.value); setErrors((current) => ({ ...current, preferredTimeSlot: undefined })); }} onBlur={() => validateField("preferredTimeSlot")} disabled={!preferredTime} aria-invalid={Boolean(errors.preferredTimeSlot)} aria-describedby={errors.preferredTimeSlot ? "preferredTimeSlot-error" : undefined} required><option value="" disabled>{preferredTime ? "희망 시간대를 선택해 주세요" : "상담 희망 시간을 먼저 선택해 주세요"}</option>{timeOptions.find((time) => time.label === preferredTime)?.slots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}</select>{fieldError("preferredTimeSlot")}</label>
        <fieldset className="weekday-field"><legend>상담 가능 요일 <small>(선택)</small></legend><p>가능한 요일을 선택하면 상담 일정 조율에 참고합니다.</p><div>{weekdayOptions.map((day) => <label key={day} className={preferredDays.includes(day) ? "selected" : ""}><input type="checkbox" checked={preferredDays.includes(day)} onChange={() => setPreferredDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day])} />{day}</label>)}</div></fieldset>
        <fieldset className="contact-method-field" aria-describedby={errors.preferredContactMethod ? "preferredContactMethod-error" : undefined}><legend>선호 연락 방법</legend><p>상담 전담자가 안내를 드릴 방법을 선택해 주세요.</p><div className="contact-method-options">{contactMethodOptions.map((method) => <label key={method.value} className={`contact-method-option ${preferredContactMethod === method.value ? "selected" : ""}`}><input type="radio" name="preferredContactMethod" value={method.value} checked={preferredContactMethod === method.value} onChange={() => { setPreferredContactMethod(method.value); setErrors((current) => ({ ...current, preferredContactMethod: undefined })); }} required /><strong>{method.value}</strong><small>{method.caption}</small></label>)}</div>{fieldError("preferredContactMethod")}</fieldset>
        {attribution.referralCode && <div className="referral-note"><Check size={15} /> 추천 코드 <strong>{attribution.referralCode}</strong>가 적용되었어요.</div>}
        <div className="consent-box"><div className="consent-copy"><ShieldCheck size={19} /><div><strong>개인정보 수집 및 이용 동의</strong><p>수집 항목·이용 목적·보유 기간을 확인해 주세요.</p><button type="button" onClick={() => setPrivacyDialogOpen(true)}>상세 내용 확인하기</button></div></div><div className="consent-summary"><span>보유·이용 기간</span><strong>상담 종료일로부터 1년</strong></div><label className="consent-check"><input type="checkbox" checked={consent} onChange={(event) => requestConsentChange(event.target.checked)} aria-invalid={Boolean(errors.consent)} aria-describedby={errors.consent ? "consent-error" : undefined} /><span>상세 내용을 확인했으며, 개인정보 수집 및 이용에 동의합니다. <em>(필수)</em></span></label>{fieldError("consent")}</div>
        <p className="apply-draft-note">이름·연락처는 저장하지 않으며, 상담 선호 정보만 이 브라우저 탭에 잠시 보관됩니다.</p>
        <button className="apply-submit" type="submit" disabled={submit.isPending}>{submit.isPending ? "신청 정보를 전송하고 있어요" : "상담 신청하기"}</button>
      </form>
      <button type="button" className="apply-back" onClick={() => setLocation("/")}>소개 페이지로 돌아가기</button>
      <div className="apply-legal-links" style={{ textAlign: "center", fontSize: "11px", color: "#64748b", margin: "16px 0" }}>
        <a href={`${import.meta.env.VITE_CUSTOMER_SITE_URL || ""}/privacy`} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>개인정보처리방침</a>
        <span style={{ margin: "0 8px" }}>|</span>
        <a href={`${import.meta.env.VITE_CUSTOMER_SITE_URL || ""}/terms`} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>이용약관</a>
      </div>
    </main>
    <PrivacyConsentDialog open={privacyDialogOpen} onOpenChange={setPrivacyDialogOpen} onAccept={acceptPrivacy} />
  </div>;
}
