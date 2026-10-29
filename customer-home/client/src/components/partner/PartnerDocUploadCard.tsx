import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { FileText, UploadCloud, RefreshCw, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";

const DOC_TYPES = [
  { value: "id_card", label: "신분증" },
  { value: "bank_book", label: "통장 사본" },
  { value: "tax_registration", label: "사업자등록증 (선택)" },
] as const;

type DocTypeValue = (typeof DOC_TYPES)[number]["value"];
const STATUS_LABELS: Record<string, string> = { submitted: "확인 중", approved: "확인 완료", rejected: "반려" };

export function PartnerDocUploadCard({ token }: { token: string }) {
  const [docType, setDocType] = useState<DocTypeValue>("id_card");
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const docsQuery = trpc.partnerPortal.docs.useQuery({ token }, { enabled: Boolean(token), retry: false });
  const uploadMutation = trpc.partnerPortal.uploadDoc.useMutation({
    onSuccess: () => {
      toast.success("서류가 성공적으로 업로드되었습니다.");
      setFile(null);
      docsQuery.refetch();
    },
    onError: (err) => { toast.error(err.message || "서류 업로드에 실패했습니다."); },
    onSettled: () => { setIsUploading(false); },
  });

  if (docsQuery.isError) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-emerald-700 shrink-0" />
          <h3 className="font-semibold text-slate-800 text-base">서류 제출</h3>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed break-keep">
          서류 제출은 아직 준비 중이에요. 필요한 서류는 담당자가 따로 안내해 드려요.
        </p>
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(selected.type)) {
      toast.error("jpg, png, webp, pdf 형식의 파일만 업로드할 수 있습니다.");
      e.target.value = "";
      return;
    }
    if (selected.size > 1_000_000) {
      toast.error("서류 파일 크기는 1MB 이하여야 합니다.");
      e.target.value = "";
      return;
    }
    setFile(selected);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) { toast.error("업로드할 파일을 선택해 주세요."); return; }
    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      if (!base64) {
        toast.error("파일 변환에 실패했습니다.");
        setIsUploading(false);
        return;
      }
      uploadMutation.mutate({
        token, docType, fileName: file.name.replace(/[^\w.-]/g, "_"), base64, mimeType: file.type as any,
      });
    };
    reader.onerror = () => { toast.error("파일 읽기에 실패했습니다."); setIsUploading(false); };
    reader.readAsDataURL(file);
  };

  const docs = docsQuery.data ?? [];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-emerald-700" />
          <h3 className="font-semibold text-slate-800 text-base">서류 제출</h3>
        </div>
        {docsQuery.isFetching && <RefreshCw className="w-4 h-4 animate-spin text-slate-400" />}
      </div>
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 leading-relaxed">
        <p className="font-medium text-slate-800">신분증은 주민등록번호 뒷자리를 가리고 올려 주세요.</p>
        <p className="mt-0.5 text-slate-500">제출한 서류는 비공개 저장소에 보관되고 담당자만 볼 수 있어요.</p>
      </div>
      <form onSubmit={handleUpload} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select value={docType} onChange={(e) => setDocType(e.target.value as DocTypeValue)} className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600">
            {DOC_TYPES.map((d) => (<option key={d.value} value={d.value}>{d.label}</option>))}
          </select>
          <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" onChange={handleFileChange} className="sm:col-span-2 text-xs text-slate-500 file:mr-2 file:py-2 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer border border-slate-300 rounded-lg p-1" />
        </div>
        <Button type="submit" size="sm" disabled={!file || isUploading || uploadMutation.isPending} className="w-full text-xs bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center gap-1.5">
          <UploadCloud className="w-4 h-4" />
          <span>{isUploading || uploadMutation.isPending ? "업로드 중..." : "서류 제출하기"}</span>
        </Button>
      </form>
      {docs.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <h4 className="text-xs font-semibold text-slate-700">제출 목록</h4>
          <div className="divide-y divide-slate-100">
            {docs.map((doc: any) => {
              const typeLabel = DOC_TYPES.find((d) => d.value === doc.docType)?.label || doc.docType;
              const dateStr = doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString("ko-KR") : "-";
              const statusText = STATUS_LABELS[doc.status] || doc.status;
              const badgeClass = doc.status === "approved" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : doc.status === "rejected" ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-slate-100 text-slate-600";
              return (
                <div key={doc.id} className="py-2 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-medium text-slate-800">{typeLabel}</span>
                    <span className="text-slate-400 ml-2">{dateStr}</span>
                    {doc.status === "rejected" && doc.rejectionReason && (
                      <p className="text-[11px] text-rose-600 mt-0.5">반려 사유: {doc.rejectionReason}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded font-medium ${badgeClass}`}>{statusText}</span>
                    {doc.viewUrl && (
                      <a href={doc.viewUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:text-emerald-800 p-1" title="서류 보기">
                        <Eye className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
