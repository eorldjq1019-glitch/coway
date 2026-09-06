import React, { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import "./PiiWatermark.css";

function formatKstTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day} ${hours}:${minutes}`;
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
