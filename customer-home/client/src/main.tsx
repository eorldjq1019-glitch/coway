import { z } from "zod";
z.config({ jitless: true });

import { initClientMonitoring } from "@/lib/monitoring";
import { trpc } from "@/lib/trpc";
import { COOKIE_NAME, UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { startLogin } from "./const";
import "./index.css";

try {
  localStorage.removeItem("coway_offline_consultation_queue_v1");
} catch {
  // Ignore
}

initClientMonitoring();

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
        if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) {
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

document.addEventListener("contextmenu", (event) => {
  const target = event.target as HTMLElement;
  if (target.closest("input, textarea, [contenteditable]")) return;
  event.preventDefault();
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
