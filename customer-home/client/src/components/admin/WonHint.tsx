import React from "react";
import { formatKoreanWon } from "@/lib/money";

export function WonHint({ value }: { value?: string | number | null }) {
  const text = formatKoreanWon(value);
  if (!text) return null;
  return (
    <span className="mt-1 block text-[11px]" style={{ color: "var(--admin-text-muted)" }}>
      {text}
    </span>
  );
}
