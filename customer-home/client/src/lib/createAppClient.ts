import { trpc } from "@/lib/trpc";
import { COOKIE_NAME, UNAUTHED_ERR_MSG } from "@shared/const";
import { QueryClient } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError, type TRPCLink } from "@trpc/client";
import { observable } from "@trpc/server/observable";
import superjson from "superjson";
import { startLogin } from "../const";
import { toFriendlyMessage } from "./friendlyError";

export const redirectToLoginIfUnauthorized = (error: unknown) => {
  if (!(error instanceof TRPCClientError)) return;
  if (typeof window === "undefined") return;

  const isUnauthorized = error.message === UNAUTHED_ERR_MSG;

  if (!isUnauthorized) return;

  startLogin();
};

export async function createAppHeaders(mode: "customer" | "admin"): Promise<Record<string, string>> {
  if (mode === "admin") {
    try {
      const { getFirebase } = await import("./firebase");
      const { auth } = await getFirebase();
      const firebaseToken = await auth?.currentUser?.getIdToken?.();
      if (firebaseToken) return { Authorization: `Bearer ${firebaseToken}` };
    } catch {
      // Ignore if firebase not configured
    }
  }

  // Preview auto-login fallback: when the browser blocks iframe cookies
  // (Safari ITP / private browsing / WebView), the runtime mirrors the
  // session into sessionStorage so we can forward it as a Bearer token.
  try {
    const raw = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("manus-cookie") : null;
    if (raw) {
      const prefix = `${COOKIE_NAME}=`;
      const pair = raw.split(";").find((s) => s.trim().startsWith(prefix));
      const token = pair?.trim().slice(prefix.length);
      if (token) return { Authorization: `Bearer ${token}` };
    }
  } catch {
    // sessionStorage unavailable
  }
  return {};
}

export function createAppClient(mode: "customer" | "admin") {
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

  queryClient.getQueryCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error") {
      const error = event.query.state.error;
      redirectToLoginIfUnauthorized(error);
      const code = (error as any)?.data?.code ?? (error as any)?.code ?? "QUERY_ERROR";
      const path =
        typeof event.query.queryKey?.[0] === "string"
          ? event.query.queryKey[0]
          : (event.query.queryKey?.[0] as any)?.join?.(".") ?? "query";
      console.error(`[API Query Error] code=${code} path=${path}`);
    }
  });

  queryClient.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error") {
      const error = event.mutation.state.error;
      redirectToLoginIfUnauthorized(error);
      const code = (error as any)?.data?.code ?? (error as any)?.code ?? "MUTATION_ERROR";
      const path =
        typeof event.mutation.options?.mutationKey?.[0] === "string"
          ? event.mutation.options.mutationKey[0]
          : (event.mutation.options?.mutationKey?.[0] as any)?.join?.(".") ?? "mutation";
      console.error(`[API Mutation Error] code=${code} path=${path}`);
    }
  });

  const friendlyErrorLink: TRPCLink<any> = () => {
    return ({ next, op }) => {
      return observable((observer) => {
        return next(op).subscribe({
          next(value) {
            observer.next(value);
          },
          error(err) {
            redirectToLoginIfUnauthorized(err);
            if (err && typeof err.message === "string") {
              err.message = toFriendlyMessage(err.message);
            }
            observer.error(err);
          },
          complete() {
            observer.complete();
          },
        });
      });
    };
  };

  const trpcClient = trpc.createClient({
    links: [
      friendlyErrorLink,
      httpBatchLink({
        url: "/api/trpc",
        transformer: superjson,
        headers: () => createAppHeaders(mode),
        fetch(input, init) {
          return globalThis.fetch(input, {
            ...(init ?? {}),
            credentials: "include",
          });
        },
      }),
    ],
  });

  return { queryClient, trpcClient };
}
