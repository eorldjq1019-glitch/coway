import React from "react";
import type { FooterColumn, FooterLink } from "./types";
import { FooterLinkItem } from "./FooterLinkItem";

interface FooterTopBandProps {
  logoSrc?: string;
  brand: string;
  blurb?: string;
  columns: FooterColumn[];
  renderLink?: (link: FooterLink, className?: string) => React.ReactNode;
}

export function FooterTopBand({ logoSrc, brand, blurb, columns, renderLink }: FooterTopBandProps) {
  return (
    <div className="dcf-top dcf-rise" style={{ "--d": "0ms" } as React.CSSProperties}>
      {logoSrc ? (
        <div className="dcf-brand">
          <img className="dcf-logoimg" src={logoSrc} alt={brand} />
        </div>
      ) : (
        <div className="dcf-brand">
          <span className="dcf-logo" aria-hidden="true">
            <svg viewBox="-60 -150 120 120" width="30" height="30">
              <g className="dcf-art">
                <path className="a" d="M0 -140 C-10 -122 -40 -96 -40 -72 C-40 -50 -22 -38 0 -38 C22 -38 40 -50 40 -72 C40 -96 10 -122 0 -140 Z" />
                <circle cx="-12" cy="-74" r="7" />
                <circle className="k" cx="-12" cy="-74" r="3.4" />
                <circle cx="12" cy="-74" r="7" />
                <circle className="k" cx="12" cy="-74" r="3.4" />
                <path className="n" d="M-8 -58 C-3 -53 3 -53 8 -58" />
              </g>
            </svg>
          </span>
          <span className="dcf-brandname">{brand}</span>
        </div>
      )}
      {blurb && <p className="dcf-blurb">{blurb}</p>}
      {columns.length > 0 && (
        <nav className="dcf-cols" aria-label="Footer">
          {columns.map((col) => (
            <div className="dcf-col" key={col.title}>
              <h3 className="dcf-coltitle">{col.title}</h3>
              <ul>
                {col.links.map((l) => (
                  <li key={l.label}>
                    <FooterLinkItem link={l} className="dcf-link" renderLink={renderLink} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      )}
    </div>
  );
}
