import { useEffect, useRef } from "react";
import { useRoute } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";

export interface SharedPlan {
  token: string;
  productIds: string[];
  term: string;
  budget: string;
  monthlyTotal: number;
  brandMessage: string;
  expiresAt: Date | string;
}

export function useSharedPlan() {
  const { t } = useI18n();
  const [match1, params1] = useRoute("/r/:token");
  const [match2, params2] = useRoute("/:lang/r/:token");

  const token = (match1 ? params1?.token : match2 ? params2?.token : "") ?? "";
  const isValidToken = typeof token === "string" && token.length >= 6;

  const query = trpc.sharePlan.resolve.useQuery(
    { token },
    { enabled: isValidToken, retry: false }
  );

  const errorNotified = useRef(false);

  useEffect(() => {
    if (isValidToken && (query.isError || (query.isSuccess && !query.data))) {
      if (!errorNotified.current) {
        errorNotified.current = true;
        toast.error(t("home.share.invalid"));
      }
    }
  }, [isValidToken, query.isError, query.isSuccess, query.data, t]);

  const sharedPlan = (query.data ?? undefined) as SharedPlan | undefined;

  return {
    token: isValidToken ? token : undefined,
    sharedPlan,
    isLoading: isValidToken && query.isLoading,
  };
}
