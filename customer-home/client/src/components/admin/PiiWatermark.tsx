import React, { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import "./PiiWatermark.css";

function formatKstTime(d: Date): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  let hour = get("hour");
  if (hour === "24") hour = "00";
  const minute = get("minute");
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

export function PiiWatermark() {
  const { t } = useI18n();
  const meQuery = trpc.admin?.me?.useQuery ? trpc.admin.me.useQuery() : ({ data: null } as any);
  const [timeStr, setTimeStr] = useState(() => formatKstTime(new Date()));

  useEffect(() => {
    const update = () => setTimeStr(formatKstTime(new Date()));
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, []);

  const name = meQuery.data?.name || meQuery.data?.email?.split("@")[0] || "User";
  const rawId = meQuery.data?.openId || meQuery.data?.email || "ADMIN";
  const shortId = rawId.slice(0, 6);
  const viewingLabel = t("watermark.viewingPii", { defaultValue: "Viewing PII" });

  const watermarkText = `${name} · ${shortId} · ${timeStr} · ${viewingLabel}`;
  const items = Array.from({ length: 48 }, (_, i) => i);

  return (
    <aside
      className="pii-watermark-overlay"
      aria-hidden="true"
      data-testid="pii-watermark"
      style={{ pointerEvents: "none" }}
    >
      <div className="pii-watermark-grid">
        {items.map((i) => (
          <div key={i} className="pii-watermark-item">
            {watermarkText}
          </div>
        ))}
      </div>
    </aside>
  );
}

export default PiiWatermark;
