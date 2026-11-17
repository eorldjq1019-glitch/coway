import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { V2Hero } from "@/components/landingV2/V2Hero";
import { V2Compare, V2Items, V2Products, V2Steps, V2What } from "@/components/landingV2/V2Sections";
import { V2Faq, V2Inquiry, V2Prep } from "@/components/landingV2/V2Bottom";
import { V2Bar } from "@/components/landingV2/V2Bar";
import { LandingFine } from "@/components/landing/LandingFine";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { InquirySheet } from "@/components/landing/InquirySheet";
import { InquiryDoneModal, type InquiryDoneModalSummary } from "@/components/landing/InquiryDoneModal";
import { trpc } from "@/lib/trpc";
import { track as trackEvent } from "@/lib/track";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import "@/styles/landing.css";
import "@/styles/landingV2.css";
import "@/styles/landingV2b.css";

/** /v2 — 같은 내용(v1)을 세로 한 줄 광고 랜딩 구성으로. 문의는 모달로만, `/` 는 그대로. */
export default function V2Home() {
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);
  const { mutate: track } = trpc.public.track.useMutation();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [done, setDone] = useState<null | { state: "sent" | "existing"; summary: InquiryDoneModalSummary }>(null);
  const timerRef = useRef<number | null>(null);
  const handleCloseDone = useCallback(() => setDone(null), []);
  const openInquiry = useCallback(() => setSheetOpen(true), []);

  useEffect(() => () => { if (timerRef.current != null) window.clearTimeout(timerRef.current); }, []);
  useEffect(() => {
    track({ eventType: "page_view", path: "/v2", visitorId, ...attribution });
    trackEvent("page_view", "/v2");
  }, [attribution, track, visitorId]);

  const onHeaderClick = (e: React.MouseEvent) => { e.preventDefault(); openInquiry(); };

  return (
    <div className="lp v2p">
      <div className="v2-wrap">
        <header className="v2-hd">
          <a className="v2-hd__logo" href="#top" aria-label="장팀장렌탈 처음으로">장팀장렌탈</a>
          <a className="v2-hd__cta" href="#inquiry" data-sheet data-ev="cta_header" onClick={onHeaderClick}>무료 상담</a>
        </header>
        <main id="main">
          <V2Hero />
          <div className="v2-band">영업 말고, 소개만 해요<br /><b>신청한다고 가입·결제되지 않아요</b></div>
          <V2What />
          <V2Steps />
          <V2Products />
          <V2Items />
          <V2Compare />
          <V2Faq />
          <V2Inquiry onInquiry={openInquiry} />
          <V2Prep />
          <LandingFine />
        </main>
      </div>
      <LandingFooter />
      <div className="v2-bar-space" aria-hidden="true" />
      <V2Bar onInquiry={openInquiry} />
      <InquirySheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onDone={(r) => {
          if (timerRef.current != null) window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => setDone(r), 340);
        }}
      />
      <InquiryDoneModal
        open={!!done}
        state={done?.state ?? "sent"}
        summary={done?.summary ?? { name: "", phone: "", time: "", via: "" }}
        onClose={handleCloseDone}
      />
    </div>
  );
}
