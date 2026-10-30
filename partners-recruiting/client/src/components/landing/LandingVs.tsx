import React from "react";
import { LandingText } from "./LandingText";

export interface LandingVsProps {
  onInquiry?: () => void;
}

export function LandingVs({ onInquiry }: LandingVsProps) {
  const handleInquiryClick = () => {
    if (onInquiry) {
      onInquiry();
    } else {
      const el = document.getElementById("apply");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="ch" aria-labelledby="vsTitle">
      <div className="ch__side">
        <div className="ch__ico" aria-hidden="true">💡</div>
        <h2 className="ch__t" id="vsTitle">
          <LandingText k="vs.title" />
        </h2>
        <p className="ch__d"><LandingText k="vs.desc" /></p>
      </div>
      <div className="ch__body">
        <div className="vs">
          <div className="mc mc--soft">
            <h3><LandingText k="vs.direct.title" /></h3>
            <b className="big"><LandingText k="vs.direct.lead" /></b>
          </div>
          <div className="mc mc--blue">
            <h3><LandingText k="vs.referral.title" /></h3>
            <b className="big"><LandingText k="vs.referral.lead" /></b>
            <ul>
              <li><LandingText k="vs.referral.item1" /></li>
              <li><LandingText k="vs.referral.item2" /></li>
              <li><LandingText k="vs.referral.item3" /></li>
            </ul>
          </div>
        </div>
        <p className="note"><LandingText k="vs.note" /></p>
        <button className="stripe" type="button" data-sheet data-ev="cta_vs" onClick={handleInquiryClick}>
          <LandingText k="vs.cta" /><small>문의하기 ›</small>
        </button>
      </div>
    </section>
  );
}
