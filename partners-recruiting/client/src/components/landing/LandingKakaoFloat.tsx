import React, { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import { LandingText } from "./LandingText";
import "@/styles/landingKakaoFloat.css";

const KAKAO_LABELS = ["카카오톡", "카카오"];

/** 화면 우측 하단 카카오톡 바로 상담 버튼 (PL-KK1). LandingApply 의 카카오 버튼과 같은 판정. */
export function LandingKakaoFloat() {
  const { data: config } = trpc.public.config.useQuery();
  const { mutate: track } = trpc.public.track.useMutation();
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);

  const kakaoUrl = config?.kakaoChannelUrl;
  const methods = config?.applyContactMethods as readonly string[] | undefined;
  const kakaoAllowed = !Array.isArray(methods) || methods.length === 0 || methods.some((m) => KAKAO_LABELS.includes(m));
  if (!kakaoUrl || !kakaoAllowed) return null;

  const handleClick = () => {
    track({ eventType: "kakao_click", path: "/#kakao-float", visitorId, ...attribution });
  };

  return (
    <a
      className="kk"
      id="kakaoFloat"
      href={kakaoUrl}
      target="_blank"
      rel="noopener noreferrer"
      data-ev="float_kakao"
      aria-label="카카오톡으로 바로 상담하기"
      onClick={handleClick}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 3.5c-5 0-9 3.2-9 7.1 0 2.5 1.6 4.7 4.1 5.9l-.9 3.4c-.1.3.3.6.6.4l4-2.6c.4 0 .8.1 1.2.1 5 0 9-3.2 9-7.2S17 3.5 12 3.5z"
          fill="currentColor"
        />
      </svg>
      <span className="kk__short"><LandingText k="bar.kakao" /></span>
      <span className="kk__long">카카오톡으로 바로 상담하기</span>
    </a>
  );
}
export default LandingKakaoFloat;
