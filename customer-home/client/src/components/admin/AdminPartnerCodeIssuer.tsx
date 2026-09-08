import { useState } from "react";
import { PlusCircle, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import "./AdminPartnerCodeIssuer.css";

interface AdminPartnerCodeIssuerProps {
  onCreated?: () => void;
}

export function AdminPartnerCodeIssuer({ onCreated }: AdminPartnerCodeIssuerProps) {
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createMutation = trpc.partnerAdmin.createReferralCode.useMutation({
    onSuccess: () => {
      toast.success(`추천인 코드 [${code.trim().toUpperCase()}] 가 발급되었습니다.`);
      setCode("");
      setLabel("");
      setOwnerName("");
      setErrorMessage(null);
      onCreated?.();
    },
    onError: (err) => {
      setErrorMessage(err.message || "추천인 코드 발급 중 오류가 발생했습니다.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanCode = code.trim().toUpperCase();
    const cleanLabel = label.trim();
    const cleanOwner = ownerName.trim();

    if (!cleanCode) {
      setErrorMessage("추천인 코드를 입력해 주세요.");
      return;
    }
    if (!/^[A-Z0-9_-]{3,32}$/.test(cleanCode)) {
      setErrorMessage("코드는 3~32자의 영문 대문자, 숫자, 밑줄(_), 하이픈(-)만 가능합니다.");
      return;
    }
    if (cleanLabel.length < 2 || cleanLabel.length > 80) {
      setErrorMessage("라벨/설명은 2~80자 사이로 입력해 주세요.");
      return;
    }

    createMutation.mutate({
      code: cleanCode,
      label: cleanLabel,
      ownerName: cleanOwner ? cleanOwner : undefined,
    });
  };

  return (
    <div className="partner-code-issuer">
      <div className="issuer-header">
        <PlusCircle size={16} color="var(--admin-accent)" />
        <h2>추천인 코드 수동 발급</h2>
        <span>오프라인 파트너스 모집 및 지점 코드를 즉시 생성합니다.</span>
      </div>

      <form className="issuer-form" onSubmit={handleSubmit}>
        <div className="issuer-grid">
          <div className="issuer-field">
            <label htmlFor="ref-code">추천인 코드 (영문/숫자 3~32자) *</label>
            <input
              id="ref-code"
              placeholder="예: GANGNAM_01"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (errorMessage) setErrorMessage(null);
              }}
              disabled={createMutation.isPending}
              maxLength={32}
            />
          </div>

          <div className="issuer-field">
            <label htmlFor="ref-label">파트너스 라벨/설명 *</label>
            <input
              id="ref-label"
              placeholder="예: 강남지점 1팀 홍길동"
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              disabled={createMutation.isPending}
              maxLength={80}
            />
          </div>

          <div className="issuer-field">
            <label htmlFor="ref-owner">소유자명 (선택)</label>
            <input
              id="ref-owner"
              placeholder="예: 홍길동"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              disabled={createMutation.isPending}
              maxLength={80}
            />
          </div>
        </div>

        {errorMessage && (
          <div className="issuer-error-banner" role="alert">
            <AlertCircle size={14} />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="issuer-actions">
          <button
            type="submit"
            className="issuer-submit-btn"
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? "발급 중..." : "코드 발급하기"}
          </button>
        </div>
      </form>
    </div>
  );
}
