import React from "react";
import { isHttpsUrl } from "@shared/partnerContract";
import { FileText, ExternalLink, CheckCircle, AlertCircle } from "lucide-react";
import { fmtKst } from "@/lib/adminDate";

export interface PartnerContractCardProps {
  contract?: {
    status: "none" | "sent" | "signed" | "declined" | "expired";
    url: string | null;
    signedAt: string | null;
  } | null;
}

export const PartnerContractCard: React.FC<PartnerContractCardProps> = ({ contract }) => {
  const status = contract?.status || "none";

  if (status === "none" || !contract) {
    return null;
  }

  if (status === "sent" && contract.url && isHttpsUrl(contract.url)) {
    return (
      <div className="bg-white border border-blue-200 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-800 text-base flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" /> 전자계약서 서명 안내
          </h3>
          <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
            서명 대기
          </span>
        </div>
        <p className="text-sm text-slate-600">
          파트너스 정식 활동을 위한 전자계약서가 발송되었습니다. 링크를 클릭하여 서명을 완료해 주세요.
        </p>
        <div className="pt-1">
          <a
            href={contract.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            계약서 서명하기 <ExternalLink size={15} />
          </a>
        </div>
      </div>
    );
  }

  if (status === "signed") {
    const formattedSignedAt = contract.signedAt ? fmtKst(contract.signedAt) : "";
    return (
      <div className="bg-white border border-green-200 rounded-xl p-5 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-800 text-base flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-600" /> 계약 완료
          </h3>
          <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-green-100 text-green-800">
            완료
          </span>
        </div>
        <p className="text-sm text-slate-600">
          계약 완료 {formattedSignedAt ? `· ${formattedSignedAt}` : ""}
        </p>
      </div>
    );
  }

  if (status === "declined" || status === "expired") {
    return (
      <div className="bg-white border border-amber-200 rounded-xl p-5 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-800 text-base flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-600" /> 계약 안내
          </h3>
          <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-800">
            {status === "declined" ? "거절" : "만료"}
          </span>
        </div>
        <p className="text-sm text-slate-600">
          계약 진행이 멈췄어요. 담당자에게 문의해 주세요.
        </p>
      </div>
    );
  }

  return null;
};
