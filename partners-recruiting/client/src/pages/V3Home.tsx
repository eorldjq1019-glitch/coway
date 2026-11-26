import React, { useCallback, useEffect, useMemo, useState } from "react";
import { V3Benefit, V3Compare, V3Gifts, V3Hero, V3Products } from "@/components/landingV3/V3Top";
import { V3Check, V3Faq, V3Footer, V3Sticky } from "@/components/landingV3/V3Bottom";
import { V3Quote } from "@/components/landingV3/V3Finder";
import { V3CounselModal, emptyV3Form } from "@/components/landingV3/V3CounselModal";
import { V3CardModal } from "@/components/landingV3/V3CardModal";
import { useV3Counsel, type V3CounselForm } from "@/components/landingV3/useV3Counsel";
import { finderInterest, finderMemo, type FinderState } from "@/components/landingV3/v3Data";
import { BUSINESS_INFO_DEFAULTS } from "@shared/businessInfoDefaults";
import { trpc } from "@/lib/trpc";
import { track as trackEvent } from "@/lib/track";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import "@/styles/landingV3.css";
import "@/styles/landingV3b.css";
import "@/styles/landingV3Modal.css";

/**
 * /v3 — 정수기 렌탈 고객 상담 랜딩. tkcnco3436-ai/jang `coway-landing-sample` 브랜치 coway/index.html 를 그대로 옮김.
 * 상담 접수만 샘플(cowaymall 게시판 중계)과 다르게 이 앱의 리드(고객 렌탈 상담)로 받는다.
 */
export default function V3Home() {
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);
  const { mutate: track } = trpc.public.track.useMutation();
  const { data: config } = trpc.public.config.useQuery();
  const csPhone = String((config as any)?.businessInfo?.csPhone ?? "").trim() || BUSINESS_INFO_DEFAULTS.csPhone;
  const counsel = useV3Counsel(attribution as Record<string, unknown>, csPhone);
  const [finder, setFinder] = useState<FinderState>({ one: "", two: "", three: "" });
  const [counselOpen, setCounselOpen] = useState(false);
  const [initial, setInitial] = useState<V3CounselForm>(emptyV3Form);
  const [cardOpen, setCardOpen] = useState(false);

  useEffect(() => {
    track({ eventType: "page_view", path: "/v3", visitorId, ...attribution });
    trackEvent("page_view", "/v3");
  }, [attribution, track, visitorId]);

  useEffect(() => {
    document.body.style.overflow = counselOpen || cardOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [counselOpen, cardOpen]);

  const openCounsel = useCallback((fromFinder = false) => {
    const form = emptyV3Form();
    if (fromFinder) {
      form.memo = finderMemo(finder);
      const v = finderInterest(finder.one);
      if (v) form.interests = [v];
    }
    counsel.reset();
    setInitial(form);
    setCounselOpen(true);
  }, [counsel, finder]);
  const closeCounsel = useCallback(() => setCounselOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (cardOpen) setCardOpen(false); else if (counselOpen) setCounselOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [cardOpen, counselOpen]);

  return (
    <div className="v3p">
      <div className="page">
        <header className="hd"><img src="/landing/logo.png" alt="장팀장렌탈" /></header>
        <main id="main">
          <V3Hero />
          <V3Benefit />
          <V3Products onCounsel={() => openCounsel(false)} onCard={() => setCardOpen(true)} />
          <V3Gifts />
          <V3Compare />
          <V3Faq />
          <V3Quote finder={finder} setFinder={setFinder} onCounsel={openCounsel} />
          <V3Check />
        </main>
        <V3Footer />
      </div>
      <V3Sticky onCounsel={() => openCounsel(false)} />
      <V3CounselModal open={counselOpen} initial={initial} done={counsel.done} message={counsel.message} pending={counsel.pending}
        onSubmit={counsel.submit} onClose={closeCounsel} />
      <V3CardModal open={cardOpen} onClose={() => setCardOpen(false)} onCounsel={() => openCounsel(false)} />
    </div>
  );
}
