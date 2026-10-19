import React from "react";
import { ExternalLink } from "lucide-react";
import { STOREFRONT_LINK_TEXTS } from "@/lib/adminNavGroups";

export interface AdminStorefrontLinkProps {
  href: string;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export function AdminStorefrontLink({
  href,
  disabled = false,
  label,
  className = "",
}: AdminStorefrontLinkProps) {
  const displayLabel = label ?? STOREFRONT_LINK_TEXTS.defaultLabel;

  if (disabled) {
    return (
      <span
        className={`admin-storefront-link inline-flex items-center gap-1 text-xs text-[var(--admin-text-muted)] cursor-not-allowed select-none ${className}`}
        title={STOREFRONT_LINK_TEXTS.disabledTooltip}
        aria-disabled="true"
      >
        <ExternalLink size={13} className="shrink-0" />
        <span>{displayLabel}</span>
      </span>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`admin-storefront-link inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] hover:underline ${className}`}
    >
      <ExternalLink size={13} className="shrink-0" />
      <span>{displayLabel}</span>
    </a>
  );
}
