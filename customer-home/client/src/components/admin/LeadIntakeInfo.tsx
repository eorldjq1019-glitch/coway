import React from "react";
import { LEAD_INTAKE_TEXTS } from "@/lib/leadIntakeTexts";

export interface LeadIntakeInfoProps {
  lead?: {
    intakeIntent?: string | null;
    planJson?: {
      interestCategories?: string[] | null;
    } | null;
    contactPreference?: {
      note?: string | null;
    } | null;
  } | null;
}

export function LeadIntakeInfo({ lead }: LeadIntakeInfoProps) {
  if (!lead) return null;

  const rawIntent = lead.intakeIntent;
  const intentLabel = rawIntent && rawIntent in LEAD_INTAKE_TEXTS.intentLabels
    ? LEAD_INTAKE_TEXTS.intentLabels[rawIntent as keyof typeof LEAD_INTAKE_TEXTS.intentLabels]
    : null;

  const rawCategories = lead.planJson?.interestCategories;
  const categoriesText = Array.isArray(rawCategories) && rawCategories.length > 0
    ? rawCategories.join(", ")
    : null;

  const noteText = lead.contactPreference?.note?.trim() || null;

  if (!intentLabel && !categoriesText && !noteText) {
    return null;
  }

  return (
    <div
      data-testid="lead-intake-info"
      style={{
        gridColumn: "span 2",
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        background: "var(--admin-bg)",
        border: "1px solid var(--admin-card-border)",
        borderRadius: "6px",
        padding: "6px 8px",
        fontSize: "11px",
        color: "var(--admin-text-main)",
      }}
    >
      {intentLabel && (
        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px" }}>
          <small style={{ color: "var(--admin-text-muted)", fontSize: "11px" }}>{LEAD_INTAKE_TEXTS.intakeButton}:</small>
          <strong style={{ color: "var(--admin-accent-text)", fontSize: "11px", fontWeight: 700 }}>{intentLabel}</strong>
        </div>
      )}
      {categoriesText && (
        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px" }}>
          <small style={{ color: "var(--admin-text-muted)", fontSize: "11px" }}>{LEAD_INTAKE_TEXTS.interestCategories}:</small>
          <strong style={{ color: "var(--admin-text-main)", fontSize: "11px" }}>{categoriesText}</strong>
        </div>
      )}
      {noteText && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: "6px", fontSize: "11px" }}>
          <small style={{ color: "var(--admin-text-muted)", fontSize: "11px", flexShrink: 0 }}>{LEAD_INTAKE_TEXTS.customerNote}:</small>
          <span style={{ color: "var(--admin-text-main)", fontSize: "11px", wordBreak: "break-all" }}>{noteText}</span>
        </div>
      )}
    </div>
  );
}
