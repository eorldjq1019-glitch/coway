import React from "react";
import { Link as WouterLink } from "wouter";
import type { FooterLink } from "./types";

export interface FooterLinkItemProps {
  link: FooterLink;
  className?: string;
  renderLink?: (link: FooterLink, className?: string) => React.ReactNode;
}

export function FooterLinkItem({ link, className, renderLink }: FooterLinkItemProps) {
  if (renderLink) {
    const custom = renderLink(link, className);
    if (custom) return <>{custom}</>;
  }

  const squiggle = (
    <svg className="dcf-squiggle" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
      <path pathLength={1} d="M1 5 C10 1 16 7 25 4 S40 1 50 4 S66 7 75 4 S90 1 99 4" />
    </svg>
  );

  if (!link.href) {
    return <span className={className}>{link.label}</span>;
  }

  if (link.href.startsWith("/")) {
    return (
      <WouterLink href={link.href} className={className}>
        <span>{link.label}</span>
        {squiggle}
      </WouterLink>
    );
  }

  const isExternal = link.href.startsWith("http://") || link.href.startsWith("https://");

  return (
    <a
      className={className}
      href={link.href}
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      <span>{link.label}</span>
      {squiggle}
    </a>
  );
}
