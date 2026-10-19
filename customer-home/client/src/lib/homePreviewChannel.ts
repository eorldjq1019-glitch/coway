import { normalizeHomeLayout, type HomeLayout } from "@shared/homeLayout";

export const PREVIEW_CHANNEL_NAME = "coway-home-preview";

export type PreviewMessage =
  | { type: "layout"; layout: HomeLayout }
  | { type: "ready" };

export function parsePreviewMessage(data: unknown): PreviewMessage | null {
  if (!data || typeof data !== "object") {
    return null;
  }
  const msg = data as { type?: unknown; layout?: unknown };
  if (msg.type === "ready") {
    return { type: "ready" };
  }
  if (msg.type === "layout") {
    if (!msg.layout || typeof msg.layout !== "object") {
      return null;
    }
    return {
      type: "layout",
      layout: normalizeHomeLayout(msg.layout),
    };
  }
  return null;
}

export function createPreviewChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  try {
    return new BroadcastChannel(PREVIEW_CHANNEL_NAME);
  } catch {
    return null;
  }
}
