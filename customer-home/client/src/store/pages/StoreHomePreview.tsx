import React, { useEffect, useState } from "react";
import type { HomeLayout } from "@shared/homeLayout";
import { StoreHomeContent } from "../StoreHomeContent";
import { createPreviewChannel, parsePreviewMessage } from "@/lib/homePreviewChannel";
import { HOME_PREVIEW_TEXT } from "./homePreviewTexts";

export function StoreHomePreview() {
  const [layout, setLayout] = useState<HomeLayout | undefined>(undefined);

  useEffect(() => {
    const channel = createPreviewChannel();
    if (!channel) return;

    channel.postMessage({ type: "ready" });

    const handleMessage = (event: MessageEvent) => {
      const parsed = parsePreviewMessage(event.data);
      if (parsed && parsed.type === "layout") {
        setLayout(parsed.layout);
      }
    };

    channel.addEventListener("message", handleMessage);

    return () => {
      channel.removeEventListener("message", handleMessage);
      channel.close();
    };
  }, []);

  return (
    <div className="min-h-screen bg-white">
      <meta name="robots" content="noindex" />
      <div
        data-testid="preview-top-banner"
        className="sticky top-0 z-50 bg-[#f7f2ea] text-[#7a6452] text-xs px-3 py-1.5 text-center font-medium border-b border-[#e5ded4]"
      >
        {HOME_PREVIEW_TEXT.banner}
      </div>
      {layout ? <StoreHomeContent layout={layout} /> : <StoreHomeContent />}
    </div>
  );
}

export default StoreHomePreview;
