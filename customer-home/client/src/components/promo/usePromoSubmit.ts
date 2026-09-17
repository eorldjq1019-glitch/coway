import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { normalizePhone } from "@/lib/phone";
import { useUtmParams } from "./useUtmParams";

export function resolveProductIds(
  category: string | "",
  products: { id: string; category: string }[],
  fallbackId?: string
): string[] {
  if (category) {
    const matched = products.find((p) => p.category === category);
    return matched ? [matched.id] : [];
  }
  return fallbackId ? [fallbackId] : [];
}

export interface PromoSubmitValues {
  name: string;
  phone: string;
  productId?: string;
  productIds?: string[];
  consent: boolean;
  website?: string;
}

export interface PromoSubmitOptions {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

export function usePromoSubmit(options?: PromoSubmitOptions) {
  const utm = useUtmParams();
  const [fieldErrors, setFieldErrors] = useState<{
    name?: boolean;
    phone?: boolean;
    consent?: boolean;
  }>({});

  const mutation = trpc.consultations.create.useMutation({
    onSuccess: () => {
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

    const preferredAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const productIds =
      values.productIds ?? (values.productId ? [values.productId] : []);

    mutation.mutate({
      idempotencyKey: crypto.randomUUID(),
      name: values.name.trim(),
      phone: values.phone.trim(),
      preferredAt,
      timezone: "Asia/Seoul",
      planJson: {
        productIds,
        monthlyTotal: 0,
      },
      preferredChannel: "phone",
      source: {
        channel: "promo",
        landing: "/promo",
        ...utm,
      },
      marketingConsent: false,
      consent: true,
      website: values.website || undefined,
    });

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
