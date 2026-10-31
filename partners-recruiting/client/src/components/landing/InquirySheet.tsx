import React, { useState, useEffect, useRef, useMemo } from "react";
import { formatKoreanMobilePhone } from "@/lib/consultationForm";
import { timeOptions } from "@/pages/ApplyTimeOptions";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import { gaLead } from "@/lib/ga4";
import { track as trackEvent } from "@/lib/track";
import { ApplyDayLockNotice, isDayLocked } from "@/pages/ApplyDayLockNotice";
import { buildInquiryPayload, validateInquiryForm, type InquiryErrors } from "./inquiryPayload";
import { LandingText } from "./LandingText";
import { useSheetDrag } from "./useSheetDrag";
import { InquiryConsent } from "./InquiryConsent";

const ALL_METHODS = [
  { value: "전화", short: "전화", label: "전화" },
  { value: "문자", short: "문자", label: "문자 메시지" },
  { value: "카카오톡", short: "카톡", label: "카카오톡" },
] as const;

export interface InquirySheetProps {
  open: boolean;
  onClose: () => void;
  initialMethod?: string;
  onDone?: (r: {
    state: "sent" | "existing";
    summary: { name: string; phone: string; time: string; via: string };
  }) => void;
}

export function InquirySheet({ open, onClose, initialMethod, onDone }: InquirySheetProps) {
  const { data: config } = trpc.public.config.useQuery();
  const { mutate: track } = trpc.public.track.useMutation();
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);
  const keyRef = useRef<string>(crypto.randomUUID());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const enabledMethods = useMemo(() => {
    const list = config?.applyContactMethods as readonly string[] | undefined;
    if (!Array.isArray(list) || list.length === 0) return ALL_METHODS;
    return ALL_METHODS.filter((m) => list.includes(m.value) || list.includes(m.label));
  }, [config?.applyContactMethods]);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [time, setTime] = useState("");
  const [via, setVia] = useState("");
  const [consents, setConsents] = useState({ privacy: false, marketing: false });
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<InquiryErrors>({});
  const [hasTrackedFormStart, setHasTrackedFormStart] = useState(false);

  const sheetRef = useRef<HTMLElement>(null);
  const grabRef = useSheetDrag(sheetRef, onClose);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const trackFormStart = () => {
    if (hasTrackedFormStart) return;
    setHasTrackedFormStart(true);
    track({ eventType: "form_started", path: "landing_sheet", visitorId, ...attribution });
    trackEvent("apply_start", "landing_sheet");
  };

  useEffect(() => {
    if (enabledMethods.length === 1) setVia(enabledMethods[0].value);
    else if (initialMethod && enabledMethods.some((m) => m.value === initialMethod)) setVia(initialMethod);
    else if (enabledMethods.length > 0 && !enabledMethods.some((m) => m.value === via)) setVia(enabledMethods[0].value);
  }, [enabledMethods, initialMethod]);

  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add("lp-lock");
    nameInputRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && sheetRef.current) {
        const focusables = sheetRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusables.length) return;
        const first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.documentElement.classList.remove("lp-lock");
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const handleInputChange = (setter: React.Dispatch<React.SetStateAction<string>>) => (e: React.ChangeEvent<HTMLInputElement>) => {
    trackFormStart();
    setter(e.target.value);
  };

  const handleConsentChange = (key: string, val: boolean) => {
    trackFormStart();
    setConsents((prev) => ({ ...prev, [key]: val }));
  };

  const mutation = trpc.public.submitConsultation.useMutation({
    onSuccess: (result: any) => {
      gaLead();
      trackEvent("apply_submit", "landing_sheet");
      setErrorMessage(null);
      const isExisting = Boolean("isExisting" in result && result.isExisting);
      const state = isExisting ? "existing" : "sent";
      const summary = { name, phone, time, via };
      if (state === "sent") {
        setName(""); setPhone(""); setTime("");
        setConsents({ privacy: false, marketing: false });
        setWebsite(""); setErrors({});
      }
      onClose();
      onDone?.({ state, summary });
    },
    onError: (error: any) => {
      setErrorMessage(error.message || "신청을 접수하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const form = { name, phone, time, via, consent: consents.privacy, website };
    const errs = validateInquiryForm(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setErrorMessage(null);
    mutation.mutate({
      ...buildInquiryPayload(form, attribution, keyRef.current),
      marketingConsent: Boolean(consents.marketing),
    } as any);
  };

  if (!open) return null;

  return (
    <>
      <div className="sheet-dim is-on" onClick={onClose} />
      <section className="sheet is-on" ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby="sheetTitle">
        <div className="sheet__grab" ref={grabRef} aria-hidden="true"><i /></div>
        <div className="sheet__hd">
          <div><h2 id="sheetTitle"><LandingText k="inquiry.title" /></h2><p><LandingText k="inquiry.desc" /></p></div>
          <button className="sheet__x" type="button" onClick={onClose} aria-label="문의하기 닫기">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="#1B1C1F" strokeWidth="2" strokeLinecap="round"/></svg>
          </button>
        </div>
        <ApplyDayLockNotice lockedWeekdays={config?.applyLockedWeekdays} />
        <form className="sheet__body" id="inqForm" onSubmit={handleSubmit} noValidate>
          <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" style={{ display: "none" }} aria-hidden="true" />
          <div className="q">
            <label><span className="l">이름</span><input ref={nameInputRef} className="input" name="name" value={name} onChange={handleInputChange(setName)} placeholder="이름을 입력해 주세요" maxLength={20} /></label>
            {errors.name && <span className="err" data-err="name">{errors.name}</span>}
          </div>
          <div className="q">
            <label><span className="l">연락처</span><input className="input" name="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => { trackFormStart(); setPhone(formatKoreanMobilePhone(e.target.value)); }} placeholder="010-0000-0000" maxLength={13} /></label>
            {errors.phone && <span className="err" data-err="phone">{errors.phone}</span>}
          </div>
          <fieldset className="q">
            <legend><LandingText k="inquiry.time.legend" /></legend>
            <div className="chips">
              {timeOptions.map((opt) => (
                <label key={opt.label}>
                  <input type="radio" name="time" value={opt.label} checked={time === opt.label} onChange={() => { trackFormStart(); setTime(opt.label); }} />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            {errors.time && <span className="err" data-err="time">{errors.time}</span>}
          </fieldset>
          <fieldset className="q">
            <legend><LandingText k="inquiry.via.legend" /></legend>
            <div className="chips">
              {enabledMethods.map((m) => (
                <label key={m.value}>
                  <input type="radio" name="via" value={m.value} checked={via === m.value} onChange={() => { trackFormStart(); setVia(m.value); }} />
                  <span>{m.value}</span>
                </label>
              ))}
            </div>
            {errors.via && <span className="err" data-err="via">{errors.via}</span>}
          </fieldset>
          <InquiryConsent values={consents} onChange={handleConsentChange} error={errors.consent} />
        </form>
        <div className="sheet__ft" id="inqFt">
          {errorMessage && <p className="err" style={{ textAlign: "center", marginBottom: "8px" }}>{errorMessage}</p>}
          <button className="btn btn--primary" type="submit" form="inqForm" id="inqSend" disabled={mutation.isPending || !consents.privacy}>
            {mutation.isPending ? "보내는 중…" : <LandingText k="inquiry.submit.btn" />}
          </button>
          <small id="inqHint"><LandingText k="inquiry.hint" /></small>
        </div>
      </section>
    </>
  );
}
export default InquirySheet;
