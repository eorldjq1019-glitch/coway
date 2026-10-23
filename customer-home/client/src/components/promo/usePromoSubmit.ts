import { useState } from "react";
import { useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { gaLead } from "@/lib/ga4";
import { normalizePhone } from "@/lib/phone";
import { useUtmParams } from "./useUtmParams";
import { buildPromoSource, normalizeLandingSlug } from "./landingSlug";
import { PROMO } from "./promoContent";

export function resolveProductIds(
  category: string | "",
  products: { id: string; category: string; image?: string }[],
  fallbackId?: string
): string[] {
  const trimmed = typeof category === "string" ? category.trim() : "";
  if (trimmed) {
    const label =
      (PROMO.categoryMap as Record<string, string>)[trimmed] ?? trimmed;
    const matched = products.filter(
      (p) => p.category === label || p.category === trimmed
    );
    if (matched.length > 0) {
      const first = matched[0];
      if (!first) return [];
      const withImage = matched.find(
        (p) => typeof p.image === "string" && p.image.trim().length > 0
      );
      return [(withImage ?? first).id];
    }
    return [];
  }
  return fallbackId ? [fallbackId] : [];
}

export interface PromoSubmitValues {
  name: string;
  phone: string;
  productId?: string;
  productIds?: string[];
  consent: boolean;
  marketing?: boolean;
  website?: string;
}

export interface PromoSubmitOptions {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
  landingSlug?: string | null;
}

export interface BuildPromoPayloadParams {
  values: PromoSubmitValues;
  effectiveSlug?: string | null;
  utm?: Record<string, string>;
  preferredAt?: string;
  idempotencyKey?: string;
}

export function buildPromoPayload({
  values,
  effectiveSlug,
  utm = {},
  preferredAt,
  idempotencyKey,
}: BuildPromoPayloadParams) {
  const productIds =
    values.productIds ?? (values.productId ? [values.productId] : []);

  return {
    idempotencyKey:
      idempotencyKey ??
      (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `promo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`),
    name: values.name.trim(),
    phone: values.phone.trim(),
    preferredAt:
      preferredAt ?? new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    timezone: "Asia/Seoul",
    planJson: {
      productIds,
      monthlyTotal: 0,
      ...(preferredAt ? {} : { preferredTimeUnset: true }),
    },
    preferredChannel: "phone" as const,
    source: buildPromoSource(effectiveSlug ?? null, utm),
    marketingConsent: values.marketing === true,
    consent: true as const,
    website: values.website || undefined,
  };
}

export function usePromoSubmit(
  optionsOrSlug?: PromoSubmitOptions | string | null,
  maybeSlug?: string | null
) {
  const [, paramsSlug] = useRoute("/p/:slug");
  const [, paramsLangSlug] = useRoute("/:lang/p/:slug");
  const urlSlug = paramsSlug?.slug ?? paramsLangSlug?.slug;

  let options: PromoSubmitOptions | undefined;
  let explicitSlug: string | null | undefined;

  if (typeof optionsOrSlug === "string" || optionsOrSlug === null) {
    explicitSlug = optionsOrSlug;
    if (typeof maybeSlug === "object") {
      options = maybeSlug ?? undefined;
    }
  } else if (optionsOrSlug && typeof optionsOrSlug === "object") {
    options = optionsOrSlug;
    if (typeof maybeSlug === "string" || maybeSlug === null) {
      explicitSlug = maybeSlug;
    } else if (options.landingSlug !== undefined) {
      explicitSlug = options.landingSlug;
    }
  }

  const effectiveSlug =
    explicitSlug !== undefined ? explicitSlug : normalizeLandingSlug(urlSlug);

  const utm = useUtmParams();
  const [fieldErrors, setFieldErrors] = useState<{
    name?: boolean;
    phone?: boolean;
    consent?: boolean;
  }>({});

  const mutation = trpc.consultations.create.useMutation({
    onSuccess: (data: any, variables: any) => {
      if (data && data.isDuplicate !== true && data.id && data.id !== "consultation-ok" && !variables?.website) {
        gaLead(data.id, effectiveSlug ? `promo_${effectiveSlug}` : "promo");
      }
      options?.onSuccess?.();
    },
    onError: (err) => {
      options?.onError?.(new Error(err.message));
    },
  });

  const submit = (values: PromoSubmitValues): boolean => {
    const isNameValid = values.name.trim().length >= 1;
    const isPhoneValid = Boolean(normalizePhone(values.phone));
    const isConsentValid = values.consent === true;

    if (!isNameValid || !isPhoneValid || !isConsentValid) {
      setFieldErrors({
        name: !isNameValid,
        phone: !isPhoneValid,
        consent: !isConsentValid,
      });
      return false;
    }

    setFieldErrors({});

    const payload = buildPromoPayload({
      values,
      effectiveSlug,
      utm,
    });

    mutation.mutate(payload);

    return true;
  };

  return {
    submit,
    fieldErrors,
    clearFieldErrors: () => setFieldErrors({}),
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    isError: mutation.isError,
    error: mutation.error,
  };
}
