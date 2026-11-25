import "./zodJitless";

import { initClientMonitoring as initMonitoring } from "@/lib/monitoring";
import { trpc } from "@/lib/trpc";
import { QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import AdminApp from "./AdminApp";
import { createAppClient } from "./lib/createAppClient";
import { CHUNK_RELOAD_KEY, isChunkLoadError } from "./lib/lazyWithReload";
import { initTrack } from "./lib/track";
import { installDevtoolsKeyBlock } from "./lib/blockDevtoolsKeys";
import "./index.css";
import "./pages/adminDarkControls.css";
import "./components/admin/adminFixes.css";
import "./components/admin/adminMobileTable.css";

try {
  localStorage.removeItem("coway_offline_consultation_queue_v1");
} catch {
  // Ignore
}

initMonitoring();

const { queryClient, trpcClient } = createAppClient("admin");

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", () => {
    try {
      const alreadyAttempted = sessionStorage.getItem(CHUNK_RELOAD_KEY);
      if (!alreadyAttempted) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, "true");
        window.location.reload();
      }
    } catch {
      // sessionStorage unavailable
    }
  });

  window.addEventListener("unhandledrejection", (event) => {
    if (isChunkLoadError(event.reason)) {
      try {
        const alreadyAttempted = sessionStorage.getItem(CHUNK_RELOAD_KEY);
        if (!alreadyAttempted) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, "true");
          window.location.reload();
        }
      } catch {
        // sessionStorage unavailable
      }
    }
  });
}

document.addEventListener("contextmenu", (event) => {
  const target = event.target as HTMLElement;
  if (target.closest("input, textarea, [contenteditable]")) return;
  event.preventDefault();
});

installDevtoolsKeyBlock(document);

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element '#root' was not found in document");
}

initTrack("customer");

createRoot(rootElement).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <AdminApp />
    </QueryClientProvider>
  </trpc.Provider>
);
