import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingHero } from "@/components/landing/LandingHero";
import { LandingWhat } from "@/components/landing/LandingWhat";
import { LandingSteps } from "@/components/landing/LandingSteps";
import { LandingVs } from "@/components/landing/LandingVs";
import { LandingCalc } from "@/components/landing/LandingCalc.tsx";
import { LandingCompare } from "@/components/landing/LandingCompare";
import { LandingReviews } from "@/components/landing/LandingReviews";
import { LandingFaq } from "@/components/landing/LandingFaq";
import { LandingApply } from "@/components/landing/LandingApply";
import { LandingFine } from "@/components/landing/LandingFine";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingBar } from "@/components/landing/LandingBar";
import { InquirySheet } from "@/components/landing/InquirySheet";
import { InquiryDoneModal, type InquiryDoneModalSummary } from "@/components/landing/InquiryDoneModal";
import { trpc } from "@/lib/trpc";
import { track as trackEvent } from "@/lib/track";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import "@/styles/landing.css";

export default function Home() {
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);
  const { mutate: track } = trpc.public.track.useMutation();
  const { data: config } = trpc.public.config.useQuery();
  const { data: testimonials } = trpc.public.content.useQuery({ type: "testimonial" });

  const [sheet, setSheet] = useState<{ open: boolean; method?: string }>({ open: false });
  const [done, setDone] = useState<null | {
    state: "sent" | "existing";
    summary: InquiryDoneModalSummary;
  }>(null);
  const handleCloseDone = useCallback(() => setDone(null), []);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current != null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    track({ eventType: "page_view", path: "/", visitorId, ...attribution });
    trackEvent("page_view", "/");
  }, [attribution, track, visitorId]);

  const commission = config?.commission;
  const hasCalcRates = Boolean(
    commission &&
      (commission.perUnitKrw != null ||
        (commission.byCategory && Object.keys(commission.byCategory).length > 0))
  );

  const hasReviews = Boolean(testimonials && testimonials.length > 0);

  const hideHeader = useMemo(
    () => ({
      calc: !hasCalcRates,
      reviews: !hasReviews,
    }),
    [hasCalcRates, hasReviews]
  );

  const hideFooter = useMemo(
    () => ({
      calc: !hasCalcRates,
      reviews: !hasReviews,
    }),
    [hasCalcRates, hasReviews]
  );

  const handleInquiry = (method?: string) => {
    setSheet({ open: true, method });
  };

  const handleCloseSheet = () => {
    setSheet((prev) => ({ ...prev, open: false }));
  };

  return (
    <div className="lp">
      <LandingHeader hide={hideHeader} />
      <main id="main">
        <div className="ed">
          <LandingHero onInquiry={() => handleInquiry()} />
          <LandingWhat />
          <LandingSteps />
          <LandingVs />
          <LandingCalc onInquiry={() => handleInquiry()} />
          <LandingCompare />
          <LandingReviews />
          <LandingFaq />
          <LandingApply onInquiry={(method) => handleInquiry(method)} />
          <LandingFine />
        </div>
      </main>
      <LandingFooter hide={hideFooter} />
      <LandingBar onInquiry={() => handleInquiry()} />
      <InquirySheet
        open={sheet.open}
        onClose={handleCloseSheet}
        initialMethod={sheet.method}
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
