import { z } from "zod";
z.config({ jitless: true });

import { initClientMonitoring as initMonitoring } from "@/lib/monitoring";
import { trpc } from "@/lib/trpc";
import { COOKIE_NAME, UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { startLogin } from "./const";
import { CHUNK_RELOAD_KEY, isChunkLoadError } from "./lib/lazyWithReload";
import { initTrack } from "./lib/track";
import { ADMIN_BASE } from "./lib/adminPath";
import "./index.css";

try {
  localStorage.removeItem("coway_offline_consultation_queue_v1");
} catch {
  // Ignore
}

initMonitoring();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const redirectToLoginIfUnauthorized = (error: unknown) => {
  if (!(error instanceof TRPCClientError)) return;
  if (typeof window === "undefined") return;

  const isUnauthorized = error.message === UNAUTHED_ERR_MSG;

  if (!isUnauthorized) return;

  startLogin();
};

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    redirectToLoginIfUnauthorized(error);
    const code = (error as any)?.data?.code ?? (error as any)?.code ?? "QUERY_ERROR";
    const path = typeof event.query.queryKey?.[0] === "string" ? event.query.queryKey[0] : (event.query.queryKey?.[0] as any)?.join?.(".") ?? "query";
    console.error(`[API Query Error] code=${code} path=${path}`);
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    redirectToLoginIfUnauthorized(error);
    const code = (error as any)?.data?.code ?? (error as any)?.code ?? "MUTATION_ERROR";
    const path = typeof event.mutation.options?.mutationKey?.[0] === "string" ? event.mutation.options.mutationKey[0] : (event.mutation.options?.mutationKey?.[0] as any)?.join?.(".") ?? "mutation";
    console.error(`[API Mutation Error] code=${code} path=${path}`);
  }
});

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      async headers() {
        if (typeof window !== "undefined" && window.location.pathname.startsWith(ADMIN_BASE)) {
          try {
            const { getFirebase } = await import("./lib/firebase");
            const { auth } = await getFirebase();
            const firebaseToken = await auth?.currentUser?.getIdToken();
            if (firebaseToken) return { Authorization: `Bearer ${firebaseToken}` };
          } catch {
            // Ignore if firebase not configured
          }
        }
        // Preview auto-login fallback: when the browser blocks iframe cookies
        // (Safari ITP / private browsing / WebView), the runtime mirrors the
        // session into sessionStorage so we can forward it as a Bearer token.
        try {
          const raw = sessionStorage.getItem("manus-cookie");
          if (raw) {
            const prefix = `${COOKIE_NAME}=`;
            const pair = raw.split(";").find(s => s.trim().startsWith(prefix));
            const token = pair?.trim().slice(prefix.length);
            if (token) return { Authorization: `Bearer ${token}` };
          }
        } catch {
          // sessionStorage unavailable
        }
        return {};
      },
      fetch(input, init) {
        return globalThis.fetch(input, {
          ...(init ?? {}),
          credentials: "include",
        });
      },
    }),
  ],
});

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

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element '#root' was not found in document");
}

initTrack("customer");

createRoot(rootElement).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
