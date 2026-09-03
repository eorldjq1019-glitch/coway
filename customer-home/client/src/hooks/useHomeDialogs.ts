import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Product, SummaryRoom } from "@/components/home/types";
import { getStoredReferralCode } from "@/hooks/useReferralAttribution";
import { useConsultValidation, type ConsultFieldErrors } from "./useConsultValidation";

interface UseHomeDialogsProps {
  products: Product[];
  selectedProducts: Product[];
  selectedIds: string[];
  totalMonthlyFee: number;
  formattedTotalMonthlyFee: string;
  term: string;
  budget: string;
  sharedToken?: string;
  onSetSelectedIds: (ids: string[]) => void;
  onSetTerm: (term: string) => void;
  onSetBudget: (budget: string) => void;
  analyticsSessionId: string;
}

export function useHomeDialogs({
  products,
  selectedProducts,
  selectedIds,
  totalMonthlyFee,
  formattedTotalMonthlyFee,
  term,
  budget,
  sharedToken,
  onSetSelectedIds,
  onSetTerm,
  onSetBudget,
  analyticsSessionId,
}: UseHomeDialogsProps) {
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

  const createConsultation = trpc.consultations.create.useMutation({
    onSuccess: (data) => {
      setPortalToken(data.portalToken);
      setConsultSent(true);
      setIdempotencyKey(crypto.randomUUID());
    },
    onError: (error) => {
      toast.error(error.message || "상담 신청에 실패했습니다. 잠시 후 다시 시도해 주세요.");
    },
  });
  const createShortLink = trpc.sharePlan.create.useMutation({
    onError: (error) => {
      toast.error(error.message || "공유 링크 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.");
    },
  });

  const shareText = `우리집 렌탈 플랜: ${selectedProducts.map((p) => p.name).join(", ")} (${term} 약정, 월 ${formattedTotalMonthlyFee}원~)`;
  const planShareUrl = shortShareUrl || `${window.location.origin}/?plan=${selectedIds.join(",")}&term=${encodeURIComponent(term)}&budget=${encodeURIComponent(budget)}`;

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(planShareUrl);
      setShareFeedback("공유 링크가 복사되었어요.");
      window.setTimeout(() => setShareFeedback(null), 2400);
    } catch { setShareFeedback("링크 복사에 실패했어요."); }
  };

  const copyPortalLink = async () => {
    if (!portalToken) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/my-consultation/${portalToken}`);
      setCopiedPortalLink(true);
      window.setTimeout(() => setCopiedPortalLink(false), 2000);
    } catch {}
  };

  const shareToKakao = () => {
    if (navigator.share) { navigator.share({ title: "우리집 렌탈 가이드", text: shareText, url: planShareUrl }).catch(() => {}); }
    else { copyShareLink(); }
  };

  const submitConsultation = (e: React.FormEvent) => {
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
    createConsultation.mutate({
      idempotencyKey,
      name: customerName.trim(),
      phone: customerPhone.trim(),
      preferredAt: preferredAt.toISOString(),
      timezone: "Asia/Seoul",
      planJson: { productIds: selectedProducts.map((p) => p.id), monthlyTotal: totalMonthlyFee, term, budget },
      sourceToken: sharedToken || undefined,
      referralCode: referralCode.trim() || undefined,
      preferredChannel: "phone",
      marketingConsent,
      consent: true,
    });
  };

  return {
    summaryOpen, setSummaryOpen,
    summaryRoom, setSummaryRoom,
    shareOpen, setShareOpen,
    shareFeedback,
    shortLinkExpiry, setShortLinkExpiry,
    recommendedPlanOpen, setRecommendedPlanOpen,
    expiredShareOpen, setExpiredShareOpen,
    bookingOpen, setBookingOpen,
    bookingDate, setBookingDate,
    bookingTime, setBookingTime,
    bookingPurpose, setBookingPurpose,
    bookingManageOpen, setBookingManageOpen,
    bookingCancelConfirmOpen, setBookingCancelConfirmOpen,
    bookingCancelled, setBookingCancelled,
    bookingManageNotice, setBookingManageNotice,
    mobileGuideOpen, setMobileGuideOpen,
    roomSheetOpen, setRoomSheetOpen,
    consultOpen, setConsultOpen,
    consultSent, setConsultSent,
    customerName, setCustomerName,
    customerPhone, setCustomerPhone,
    referralCode, setReferralCode,
    consentAgreed, setConsentAgreed,
    marketingConsent, setMarketingConsent,
    portalToken,
    copiedPortalLink,
    shareText,
    planShareUrl,
    createShortLink,
    createConsultation,
    copyShareLink,
    copyPortalLink,
    shareToKakao,
    submitConsultation,
    fieldErrors,
    setFieldErrors,
  };
}
