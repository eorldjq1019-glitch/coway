import React, { useState, useMemo } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import { LandingText } from "./LandingText";

const METHOD_CONFIG = [
  { key: "phone", label: "전화", korean: "전화" },
  { key: "sms", label: "문자", korean: "문자" },
  { key: "kakao", label: "카카오톡", korean: "카카오톡" },
] as const;

export interface LandingApplyProps {
  onInquiry?: (method: string) => void;
}

export function LandingApply({ onInquiry }: LandingApplyProps) {
  const { data: config } = trpc.public.config.useQuery();
  const { mutate: track } = trpc.public.track.useMutation();
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);

  const enabledMethods = useMemo(() => {
    const list = config?.applyContactMethods as readonly string[] | undefined;
    if (!Array.isArray(list) || list.length === 0) return METHOD_CONFIG;
    return METHOD_CONFIG.filter(
      (m) => list.includes(m.korean) || list.includes(m.label) || (m.key === "sms" && list.includes("문자 메시지"))
    );
  }, [config?.applyContactMethods]);

  const [selectedKey, setSelectedKey] = useState<string>("phone");

  const currentMethod = useMemo(() => {
    return enabledMethods.find((m) => m.key === selectedKey) || enabledMethods[0] || METHOD_CONFIG[0];
  }, [enabledMethods, selectedKey]);

  const handleInquiryClick = () => {
    track({ eventType: "cta_click", path: "/#apply", visitorId, ...attribution });
    if (onInquiry) {
      onInquiry(currentMethod.korean);
    }
  };

  const handleKakaoClick = () => {
    track({ eventType: "kakao_click", path: "/#apply", visitorId, ...attribution });
  };

  const isKakaoMethodEnabled = useMemo(() => {
    return enabledMethods.some((m) => m.key === "kakao");
  }, [enabledMethods]);

  const kakaoUrl = config?.kakaoChannelUrl;
  const showKakaoBtn = Boolean(kakaoUrl && isKakaoMethodEnabled);

  return (
    <section className="ch" id="apply" aria-labelledby="applyTitle">
      <div className="ch__side">
        <div className="ch__ico" aria-hidden="true">✉️</div>
        <h2 className="ch__t" id="applyTitle"><LandingText k="apply.title" /></h2>
        <p className="ch__d"><LandingText k="apply.desc" /></p>
      </div>
      <div className="ch__body">
        <button className="stripe" type="button" data-sheet data-ev="cta_apply_sheet" onClick={handleInquiryClick}>
          <LandingText k="apply.sheet.btn" /><small>1분 ›</small>
        </button>
        <div className="mc">
          <fieldset className="method">
            <legend><LandingText k="apply.legend" /></legend>
            {enabledMethods.map((m) => (
              <label key={m.key}>
                <input
                  type="radio"
                  name="method"
                  value={m.key}
                  checked={currentMethod.key === m.key}
                  onChange={() => setSelectedKey(m.key)}
                />
                <span>
                  <i aria-hidden="true">
                    {m.key === "phone" ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" fill="currentColor" />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                        <path d="M8 10h8M8 13.5h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                    )}
                  </i>
                  {m.label}
                </span>
              </label>
            ))}
          </fieldset>
          <div className="apply__btns">
            <Link className="btn btn--line btn--block" id="applyGo" href="/apply" data-ev="apply_official">
              <LandingText k="apply.official.btn" />
            </Link>
            {showKakaoBtn && (
              <a
                className="btn btn--weak btn--block"
                id="kakaoGo"
                href={kakaoUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-ev="apply_kakao"
                onClick={handleKakaoClick}
              >
                <LandingText k="apply.kakao.btn" />
              </a>
            )}
          </div>
          <p className="apply__legal">
            <LandingText k="apply.legal" />
          </p>
        </div>
      </div>
    </section>
  );
}
export default LandingApply;
