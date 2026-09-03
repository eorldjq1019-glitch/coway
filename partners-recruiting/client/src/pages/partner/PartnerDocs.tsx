import React, { useState } from "react";
import { useParams } from "wouter";
import { UploadCloud, CheckCircle2, AlertCircle, FileText, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { PartnerLayout } from "./PartnerLayout";

interface DocItem {
  id: string;
  type: string;
  label: string;
  fileName: string | null;
  uploaded: boolean;
  status: "submitted" | "approved" | "pending";
}

export const PartnerDocs: React.FC = () => {
  const params = useParams<{ token: string }>();
  const token = params.token || "demo-token";

  const [docs, setDocs] = useState<DocItem[]>([
    { id: "doc-1", type: "id_card", label: "주민등록증 / 운전면허증 사본", fileName: "id_card_verified.jpg", uploaded: true, status: "approved" },
    { id: "doc-2", type: "bank_book", label: "본인 명의 입금 통장 사본", fileName: "bankbook_scanned.pdf", uploaded: true, status: "submitted" },
    { id: "doc-3", type: "tax_registration", label: "사업자등록증 (해당 파트너스)", fileName: null, uploaded: false, status: "pending" },
  ]);

  const handleSimulateUpload = (id: string) => {
    setDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, uploaded: true, fileName: "uploaded_doc.jpg", status: "submitted" } : d))
    );
    toast.success("서류가 안전하게 암호화되어 제출되었습니다.");
  };

  return (
    <PartnerLayout token={token}>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <FileText className="h-5 w-5 text-cyan-400" />
            수수료 정산 서류 제출
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            원활한 수수료 원천징수 신고 및 계좌 입금을 위해 필수 증빙 서류를 등록해주세요.
          </p>
        </div>

        {/* 5년 법정보관 안내 배너 */}
        <div className="rounded-xl border border-cyan-900/40 bg-cyan-950/20 p-4 text-xs text-cyan-200 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-bold text-white">소득세법 및 국세청 규정에 따른 5년 법정 보관</h4>
            <p className="text-cyan-300/80 leading-relaxed">
              제출된 신분증 및 계좌 정보는 암호화(AES-256) 격리 보관되며, 소득세 원천징수 영수증 발급 및 세무 소명 용도로 5년간 안전하게 보존된 후 자동 영구 파기됩니다.
            </p>
          </div>
        </div>

        {/* 서류 등록 카드 목록 */}
        <div className="space-y-3">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4 gap-4"
            >
              <div className="space-y-1">
                <div className="font-semibold text-white text-sm">{doc.label}</div>
                <div className="text-xs text-slate-400 flex items-center gap-2">
                  <span>{doc.fileName ? `제출 파일: ${doc.fileName}` : "미제출 상태"}</span>
                  {doc.uploaded && (
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      doc.status === "approved"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-amber-500/20 text-amber-300"
                    }`}>
                      {doc.status === "approved" ? "검증완료" : "심사대기"}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {doc.uploaded ? (
                  <button
                    type="button"
                    onClick={() => handleSimulateUpload(doc.id)}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white"
                  >
                    <UploadCloud className="h-4 w-4" />
                    <span>재제출</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSimulateUpload(doc.id)}
                    className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500"
                  >
                    <UploadCloud className="h-4 w-4" />
                    <span>서류 등록</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </PartnerLayout>
  );
};
export default PartnerDocs;
