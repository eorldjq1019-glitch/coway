import React, { useEffect, useMemo } from "react";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingHero } from "@/components/landing/LandingHero";
import { LandingWhat } from "@/components/landing/LandingWhat";
import { LandingSteps } from "@/components/landing/LandingSteps";
import { LandingVs } from "@/components/landing/LandingVs";
import { LandingCompare } from "@/components/landing/LandingCompare";
import { LandingFine } from "@/components/landing/LandingFine";
import { LandingBar } from "@/components/landing/LandingBar";
import { trpc } from "@/lib/trpc";
import { track as trackEvent } from "@/lib/track";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import "@/styles/landing.css";

export default function Home() {
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);
  const { mutate: track } = trpc.public.track.useMutation();

  useEffect(() => {
    track({ eventType: "page_view", path: "/", visitorId, ...attribution });
    trackEvent("page_view", "/");
  }, [attribution, track, visitorId]);

  return (
    <div className="lp">
      <LandingHeader />
      <main id="main">
        <div className="ed">
          <LandingHero />
          <LandingWhat />
          <LandingSteps />
          <LandingVs />
          <LandingCompare />
          <LandingFine />
        </div>
      </main>
      <LandingBar />
    </div>
  );
}
