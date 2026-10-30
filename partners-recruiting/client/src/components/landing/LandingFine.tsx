import React from "react";
import { LandingText } from "./LandingText";

export function LandingFine() {
  return (
    <section className="fine" aria-labelledby="fineTitle">
      <h2 id="fineTitle"><LandingText k="fine.title" /></h2>
      <ul>
        <li><LandingText k="fine.item1" /></li>
        <li><LandingText k="fine.item2" /></li>
        <li><LandingText k="fine.item3" /></li>
        <li><LandingText k="fine.item4" /></li>
        <li><LandingText k="fine.item5" /></li>
        <li><LandingText k="fine.item6" /></li>
      </ul>
    </section>
  );
}
