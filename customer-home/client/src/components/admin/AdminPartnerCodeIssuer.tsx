import { useState } from "react";
import { PlusCircle, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import "./AdminPartnerCodeIssuer.css";

interface AdminPartnerCodeIssuerProps {
  onCreated?: () => void;
}

export function AdminPartnerCodeIssuer({ onCreated }: AdminPartnerCodeIssuerProps) {
  const [branchId, setBranchId] = useState<string | null>(null);
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [accordionValue, setAccordionValue] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const unitsQuery = trpc.adminOps.organizationUnits.useQuery();
  const units = (unitsQuery.data ?? []) as Array<{ id: string; name: string; unitType?: string; active?: number | boolean }>;
  const branches = units.filter((u) => u.unitType === "branch" && (u.active === 1 || u.active === true));
  const selectedBranch = branches.find((b) => b.id === branchId);

  const resetForm = () => {
    setBranchId(null);
    setOwnerName("");
    setPhone("");
    setAccordionValue("");
    setErrorMessage(null);
  };

  const createMutation = trpc.partnerAdmin.createReferralCode.useMutation({
    onSuccess: (res) => {
      toast.success(`추천인 코드 [${res.code}]가 발급되었습니다.`);
      resetForm();
      onCreated?.();
    },
    onError: (err) => {
      setErrorMessage(err.message || "추천인 코드 발급 중 오류가 발생했습니다.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!branchId) {
      setErrorMessage("지점을 선택해 주세요.");
      return;
    }
    const cleanOwner = ownerName.trim();
    if (cleanOwner.length < 2) {
      setErrorMessage("이름은 2자 이상 입력해 주세요.");
      return;
    }
    const cleanPhone = phone.trim();
    if (!/^01[016789]-?\d{3,4}-?\d{4}$/.test(cleanPhone)) {
      setErrorMessage("올바른 휴대폰 번호 형식이 아닙니다.");
      return;
    }

    createMutation.mutate({
      branchId,
      ownerName: cleanOwner,
      phone: cleanPhone,
    });
  };

  const isSubmitDisabled = createMutation.isPending || !branchId || !ownerName.trim() || !phone.trim() || branches.length === 0;

  return (
    <div className="partner-code-issuer">
      <div className="issuer-header">
        <PlusCircle size={16} color="var(--admin-accent)" />
        <h2>추천인 코드 자동 발급</h2>
        <span>지점을 선택하고 이름과 연락처를 입력하면 코드가 자동 발급됩니다.</span>
      </div>

      <form className="issuer-form" onSubmit={handleSubmit}>
        <div className="issuer-grid">
          <div className="issuer-field">
            <label>소속 지점 *</label>
            {branches.length === 0 ? (
              <span style={{ fontSize: "var(--admin-fs-xs)", color: "var(--admin-text-muted)", padding: "6px 0" }}>
                등록된 지점이 없습니다. 운영 설정에서 지점을 먼저 등록해 주세요.
              </span>
            ) : (
              <Accordion type="single" collapsible value={accordionValue} onValueChange={setAccordionValue}>
                <AccordionItem value="branch" className="border rounded-md px-3 bg-[var(--admin-bg)] border-[var(--admin-card-border)]">
                  <AccordionTrigger className="py-2 text-sm hover:no-underline font-normal text-[var(--admin-text-main)]">
                    {selectedBranch ? selectedBranch.name : "지점 선택"}
                  </AccordionTrigger>
                  <AccordionContent className="pt-1 pb-2 flex flex-col gap-1 max-h-48 overflow-y-auto">
                    {branches.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className={`text-left px-2 py-1.5 rounded text-xs transition-colors hover:bg-[var(--admin-hover-bg)] ${
                          b.id === branchId ? "font-bold text-[var(--admin-accent)]" : "text-[var(--admin-text-main)]"
                        }`}
                        onClick={() => {
                          setBranchId(b.id);
                          setAccordionValue("");
                          if (errorMessage) setErrorMessage(null);
                        }}
                      >
                        {b.name}
                      </button>
                    ))}
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}
          </div>

          <div className="issuer-field">
            <label htmlFor="ref-owner">이름 *</label>
            <input
              id="ref-owner"
              placeholder="예: 홍길동"
              value={ownerName}
              onChange={(e) => {
                setOwnerName(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              disabled={createMutation.isPending}
              maxLength={40}
            />
          </div>

          <div className="issuer-field">
            <label htmlFor="ref-phone">전화번호 *</label>
            <input
              id="ref-phone"
              placeholder="010-1234-5678"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              disabled={createMutation.isPending}
              maxLength={20}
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
            disabled={isSubmitDisabled}
          >
            {createMutation.isPending ? "발급 중..." : "코드 발급하기"}
          </button>
        </div>
      </form>
    </div>
  );
}
