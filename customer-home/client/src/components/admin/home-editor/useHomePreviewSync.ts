import { useEffect, useRef } from "react";
import type { HomeLayout } from "@shared/homeLayout";
import { createPreviewChannel, parsePreviewMessage } from "@/lib/homePreviewChannel";

export function useHomePreviewSync(layout: HomeLayout) {
  const channelRef = useRef<BroadcastChannel | null>(null);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const channel = createPreviewChannel();
    channelRef.current = channel;
    if (!channel) return;

    const handleMessage = (event: MessageEvent) => {
      const parsed = parsePreviewMessage(event.data);
      if (parsed && parsed.type === "ready") {
        channel.postMessage({ type: "layout", layout: layoutRef.current });
      }
    };

    channel.addEventListener("message", handleMessage);

    return () => {
      channel.removeEventListener("message", handleMessage);
      channel.close();
      channelRef.current = null;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const channel = channelRef.current;
    if (!channel) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      channel.postMessage({ type: "layout", layout });
    }, 200);
  }, [layout]);
}
