import { Shield, CheckCircle2, Clock, XCircle, AlertTriangle } from "lucide-react";
import { PARTNER_PORTAL_TEXTS } from "./partnerPortalTexts";

interface PartnerReviewStatusCardProps {
  reviewStatus?: "pending" | "approved" | "rejected";
  idVerified?: boolean;
  bankAccountVerified?: boolean;
  trainingCompleted?: boolean;
  isLoading?: boolean;
}

export function PartnerReviewStatusCard({
  reviewStatus = "pending",
  idVerified = false,
  bankAccountVerified = false,
  trainingCompleted = false,
  isLoading = false,
}: PartnerReviewStatusCardProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <p className="text-xs text-slate-400">심사 진행 상황을 확인하는 중입니다...</p>
      </div>
    );
  }

  const getStatusBadge = () => {
    switch (reviewStatus) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {PARTNER_PORTAL_TEXTS.statusApproved}
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            {PARTNER_PORTAL_TEXTS.statusRejected}
          </span>
        );
      case "pending":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            {PARTNER_PORTAL_TEXTS.statusPending}
          </span>
        );
    }
  };

  const checklistItems = [
    { label: PARTNER_PORTAL_TEXTS.idVerified, verified: idVerified },
    { label: PARTNER_PORTAL_TEXTS.bankAccountVerified, verified: bankAccountVerified },
    { label: PARTNER_PORTAL_TEXTS.trainingCompleted, verified: trainingCompleted },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-800 text-base flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-700" />
            {PARTNER_PORTAL_TEXTS.reviewStatusTitle}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {PARTNER_PORTAL_TEXTS.reviewStatusDesc}
          </p>
        </div>
        <div>{getStatusBadge()}</div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
        {checklistItems.map((item) => (
          <div
            key={item.label}
            className={`p-3 rounded-lg border text-xs flex items-center justify-between transition-colors ${
              item.verified
                ? "bg-emerald-50/60 border-emerald-200 text-emerald-900"
                : "bg-slate-50 border-slate-200 text-slate-600"
            }`}
          >
            <span className="font-medium">{item.label}</span>
            {item.verified ? (
              <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                {PARTNER_PORTAL_TEXTS.verifiedBadge}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-slate-400">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {PARTNER_PORTAL_TEXTS.unverifiedBadge}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
