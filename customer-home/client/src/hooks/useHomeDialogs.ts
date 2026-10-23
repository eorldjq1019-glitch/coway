import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc"; import { gaLead } from "@/lib/ga4";
import { Product, SummaryRoom } from "@/components/home/types";
import { getStoredReferralCode } from "@/hooks/useReferralAttribution";
import { useConsultValidation, type ConsultFieldErrors } from "./useConsultValidation";
import { useI18n } from "@/lib/i18n/useI18n";
import { RentalTerm, formatTerm } from "@/lib/rentalTerm";
import { extractLeadSource } from "@/lib/leadSource";

interface UseHomeDialogsProps {
  products: Product[]; selectedProducts: Product[]; selectedIds: string[];
  totalMonthlyFee: number; formattedTotalMonthlyFee: string;
  term: RentalTerm | string; budget: string; sharedToken?: string;
  onSetSelectedIds: (ids: string[]) => void; onSetTerm: (term: any) => void;
  onSetBudget: (budget: string) => void; analyticsSessionId: string;
}

export function useHomeDialogs({
  products, selectedProducts, selectedIds, totalMonthlyFee,
  formattedTotalMonthlyFee, term, budget, sharedToken,
  onSetSelectedIds, onSetTerm, onSetBudget, analyticsSessionId,
}: UseHomeDialogsProps) {
  const { t, lang } = useI18n();
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryRoom, setSummaryRoom] = useState<SummaryRoom>("all");
  const [shareOpen, setShareOpen] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [shortShareUrl, setShortShareUrl] = useState<string | null>(null);
  const [shortLinkExpiry, setShortLinkExpiry] = useState<Date | null>(null);
  const [recommendedPlanOpen, setRecommendedPlanOpen] = useState(false);
  const [expiredShareOpen, setExpiredShareOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingDate, setBookingDate] = useState<Date | undefined>(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d; });
  const [bookingTime, setBookingTime] = useState("10:00");
  const [bookingPurpose, setBookingPurpose] = useState<"initial" | "reschedule">("initial");
  const [bookingManageOpen, setBookingManageOpen] = useState(false);
  const [bookingCancelConfirmOpen, setBookingCancelConfirmOpen] = useState(false);
  const [bookingCancelled, setBookingCancelled] = useState(false);
  const [bookingManageNotice, setBookingManageNotice] = useState<string | null>(null);
  const [mobileGuideOpen, setMobileGuideOpen] = useState(false);
  const [roomSheetOpen, setRoomSheetOpen] = useState(false);
  const [consultOpen, setConsultOpenState] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());
  const [fieldErrors, setFieldErrors] = useState<ConsultFieldErrors>({});
  const { validate } = useConsultValidation();

  const setConsultOpen = (open: boolean | ((prev: boolean) => boolean)) => {
    setConsultOpenState((prev) => {
      const next = typeof open === "function" ? open(prev) : open;
      if (next && !prev) {
        setIdempotencyKey(crypto.randomUUID());
        setWebsite("");

      }
      if (!next && prev) {
        setWebsite("");

      }
      return next;
    });
  };

  const [consultSent, setConsultSent] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [referralCode, setReferralCode] = useState(() => getStoredReferralCode());
  const [consentAgreed, setConsentAgreed] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [portalToken, setPortalToken] = useState<string | null>(null);
  const [copiedPortalLink, setCopiedPortalLink] = useState(false);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [consultationId, setConsultationId] = useState<string | undefined>(undefined);
  const [website, setWebsite] = useState("");

  const createConsultation = trpc.consultations.create.useMutation({
    onSuccess: (data) => {
      setPortalToken(data.portalToken ?? null);
      setIsDuplicate(data.isDuplicate === true);
      setConsultationId(data.id);
      setConsultSent(true);
      if (data && (data as any).isDuplicate !== true && data.id && data.id !== "consultation-ok" && !website) {
        gaLead(data.id, "home_dialog");
      }
      setIdempotencyKey(crypto.randomUUID());
      setWebsite("");

    },
    onError: (error) => {
      toast.error(error.message || t("home.toast.consultFailed"));
    },
  });
  const createShortLink = trpc.sharePlan.create.useMutation({
    onError: (error) => {
      toast.error(error.message || t("home.toast.shareCreateFailed"));
    },
  });

  const termDisplay = typeof term === "number" ? formatTerm(term, t) : term;
  const shareText = t("home.share.text", {
    products: selectedProducts.map((p) => p.name).join(", "),
    term: termDisplay,
    fee: formattedTotalMonthlyFee,
  });
  const planShareUrl = shortShareUrl || `${window.location.origin}/?plan=${selectedIds.join(",")}&term=${encodeURIComponent(term)}&budget=${encodeURIComponent(budget)}`;

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(planShareUrl);
      setShareFeedback(t("home.share.copied"));
      window.setTimeout(() => setShareFeedback(null), 2400);
    } catch { setShareFeedback(t("home.share.copyFailed")); }
  };

  const copyPortalLink = async () => {
    if (!portalToken) return;
    try {
      const langPrefix = lang === "ko" ? "" : `/${lang}`;
      await navigator.clipboard.writeText(`${window.location.origin}${langPrefix}/my-consultation/${portalToken}`);
      setCopiedPortalLink(true);
      window.setTimeout(() => setCopiedPortalLink(false), 2000);
    } catch {}
  };

  const shareToKakao = () => {
    if (navigator.share) { navigator.share({ title: t("home.share.title"), text: shareText, url: planShareUrl }).catch(() => {}); }
    else { copyShareLink(); }
  };

  const submitConsultation = (
    e: React.FormEvent,
    extra?: { contactMode?: "call" | "no-call"; installCheck?: any; email?: string }
  ) => {
    e.preventDefault();
    const errors = validate({
      phone: customerPhone,
      bookingDate,
      bookingTime,
      consentAgreed,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !consentAgreed || createConsultation.isPending) return;
    const [hour, minute] = (bookingTime || "10:00").split(":").map(Number);
    const preferredAt = new Date(bookingDate!);
    preferredAt.setHours(hour, minute, 0, 0);
    const mode = extra?.contactMode || "call";
    const contactPreference = {
      mode: mode,
      channels: mode === "no-call" ? (["sms", "portal"] as ("sms" | "portal")[]) : (["phone"] as ("phone")[]),
    };
    const quoteSnapshot = {
      monthlyFee: totalMonthlyFee,
      channel: "general" as const,
      items: selectedProducts.map((p) => ({ productId: p.id, name: p.name, monthlyFee: p.monthlyFee })),
    };
    createConsultation.mutate({
      idempotencyKey,
      name: customerName.trim(),
      phone: customerPhone.trim(),
      email: extra?.email?.trim() || undefined,
      preferredAt: preferredAt.toISOString(),
      timezone: "Asia/Seoul",
      planJson: {
        productIds: selectedProducts.map((p) => p.id),
        monthlyTotal: totalMonthlyFee,
        term: String(term),
        budget,
        ...(extra?.installCheck ? { installCheck: extra.installCheck } : {}),
      },
      quoteSnapshot,
      contactPreference,
      preferredChannel: mode === "no-call" ? "sms" : "phone",
      sourceToken: sharedToken || undefined,
      source: extractLeadSource("form") as unknown as Record<string, unknown>,
      referralCode: referralCode.trim() || undefined,
      marketingConsent,
      consent: true,
      website: website || undefined,
    });
  };

  return {
    summaryOpen, setSummaryOpen, summaryRoom, setSummaryRoom,
    shareOpen, setShareOpen, shareFeedback, shortLinkExpiry, setShortLinkExpiry,
    recommendedPlanOpen, setRecommendedPlanOpen, expiredShareOpen, setExpiredShareOpen,
    bookingOpen, setBookingOpen, bookingDate, setBookingDate, bookingTime, setBookingTime,
    bookingPurpose, setBookingPurpose, bookingManageOpen, setBookingManageOpen,
    bookingCancelConfirmOpen, setBookingCancelConfirmOpen, bookingCancelled, setBookingCancelled,
    bookingManageNotice, setBookingManageNotice, mobileGuideOpen, setMobileGuideOpen,
    roomSheetOpen, setRoomSheetOpen, consultOpen, setConsultOpen,
    consultSent, setConsultSent, customerName, setCustomerName, customerPhone, setCustomerPhone,
    referralCode, setReferralCode, consentAgreed, setConsentAgreed, marketingConsent, setMarketingConsent,
    portalToken, copiedPortalLink, isDuplicate, consultationId, shareText, planShareUrl,
    createShortLink, createConsultation, copyShareLink, copyPortalLink, shareToKakao,
    submitConsultation, fieldErrors, setFieldErrors,
    website, setWebsite,
  };
}
