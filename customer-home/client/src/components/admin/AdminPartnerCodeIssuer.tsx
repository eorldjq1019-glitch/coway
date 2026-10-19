import { useState } from "react";
import { PlusCircle, AlertCircle, Copy } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { buildReferralLink, buildReferralShareText, REFERRAL_UI_TEXT } from "@/lib/referralLink";
import { unitDisplayName } from "@shared/branchTypes";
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
  const [issuedCode, setIssuedCode] = useState<string | null>(null);

  const unitsQuery = trpc.adminOps.organizationUnits.useQuery();
  const units = (unitsQuery.data ?? []) as Array<{ id: string; name: string; unitType?: string; active?: number | boolean }>;
  const branches = units
    .filter((u) => (u.unitType === "branch" || u.unitType === "headquarters") && (u.active === 1 || u.active === true))
    .sort((a, b) => {
      const aIsHq = a.unitType === "headquarters" ? 0 : 1;
      const bIsHq = b.unitType === "headquarters" ? 0 : 1;
      if (aIsHq !== bIsHq) return aIsHq - bIsHq;
      return a.name.localeCompare(b.name, "ko");
    });
  const selectedBranch = branches.find((b) => b.id === branchId);

  const resetForm = () => {
    setBranchId(null); setOwnerName(""); setPhone(""); setAccordionValue(""); setErrorMessage(null);
  };

  const createMutation = trpc.partnerAdmin.createReferralCode.useMutation({
    onSuccess: (res) => {
      toast.success(`추천인 코드 [${res.code}]가 발급되었습니다.`);
      setIssuedCode(res.code);
      resetForm();
      onCreated?.();
    },
    onError: (err) => { setErrorMessage(err.message || REFERRAL_UI_TEXT.issuerErrorDefault); },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!branchId) return setErrorMessage(REFERRAL_UI_TEXT.issuerErrorSelectBranch);
    const cleanOwner = ownerName.trim();
    if (cleanOwner.length < 2) return setErrorMessage(REFERRAL_UI_TEXT.issuerErrorOwnerLength);
    const cleanPhone = phone.trim();
    if (!/^01[016789]-?\d{3,4}-?\d{4}$/.test(cleanPhone)) return setErrorMessage(REFERRAL_UI_TEXT.issuerErrorPhoneFormat);
    createMutation.mutate({ branchId, ownerName: cleanOwner, phone: cleanPhone });
  };

  const isSubmitDisabled = createMutation.isPending || !branchId || !ownerName.trim() || !phone.trim() || branches.length === 0;

  return (
    <div className="partner-code-issuer">
      <div className="issuer-header">
        <PlusCircle size={16} color="var(--admin-accent)" />
        <h2>{REFERRAL_UI_TEXT.issuerHeaderTitle}</h2>
        <span>{REFERRAL_UI_TEXT.issuerHeaderDesc}</span>
      </div>

      {issuedCode && (
        <div data-testid="issued-code-card" style={{ background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", borderRadius: "var(--admin-radius, 8px)", padding: "12px 14px", marginBottom: "14px", display: "flex", flexDirection: "column", gap: "8px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
              <span style={{ fontSize: "var(--admin-fs-xs)", color: "var(--admin-text-muted)" }}>{REFERRAL_UI_TEXT.issuedCodeLabel}</span>
              <strong data-testid="issued-code-value" style={{ fontSize: "var(--admin-fs-md, 16px)", color: "var(--admin-accent-text)" }}>{issuedCode}</strong>
            </div>
            <button
              type="button"
              data-testid="copy-share-btn"
              onClick={async () => {
                await navigator.clipboard.writeText(buildReferralShareText(issuedCode));
                toast.success(REFERRAL_UI_TEXT.copyShareSuccessToast);
              }}
              style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "6px 12px", fontSize: "var(--admin-fs-xs)", fontWeight: 600, color: "var(--admin-on-accent)", background: "var(--admin-accent)", border: "none", borderRadius: "var(--admin-radius-sm, 4px)", cursor: "pointer" }}
            >
              <Copy size={13} /> {REFERRAL_UI_TEXT.copyShareTextBtn}
            </button>
          </div>
          <div style={{ fontSize: "var(--admin-fs-xs)", color: "var(--admin-text-main)", wordBreak: "break-all" }}>
            <span style={{ color: "var(--admin-text-muted)", marginRight: "6px" }}>{REFERRAL_UI_TEXT.customerLinkLabel}:</span>
            <a href={buildReferralLink(issuedCode)} data-testid="issued-customer-link" target="_blank" rel="noopener noreferrer" style={{ color: "var(--admin-accent-text, var(--admin-accent))", textDecoration: "underline" }}>
              {buildReferralLink(issuedCode)}
            </a>
          </div>
          <p style={{ margin: 0, fontSize: "var(--admin-fs-xs)", color: "var(--admin-text-muted)" }}>{REFERRAL_UI_TEXT.thirtyDayNotice}</p>
        </div>
      )}

      <form className="issuer-form" onSubmit={handleSubmit}>
        <div className="issuer-grid">
          <div className="issuer-field">
            <label>{REFERRAL_UI_TEXT.issuerBranchLabel}</label>
            {branches.length === 0 ? (
              <span style={{ fontSize: "var(--admin-fs-xs)", color: "var(--admin-text-muted)", padding: "6px 0" }}>{REFERRAL_UI_TEXT.issuerNoBranches}</span>
            ) : (
              <Accordion type="single" collapsible value={accordionValue} onValueChange={setAccordionValue}>
                <AccordionItem value="branch" className="border rounded-md px-3 bg-[var(--admin-bg)] border-[var(--admin-card-border)]">
                  <AccordionTrigger className="py-2 text-sm hover:no-underline font-normal text-[var(--admin-text-main)]">
                    {selectedBranch ? unitDisplayName(selectedBranch) : REFERRAL_UI_TEXT.issuerSelectBranch}
                  </AccordionTrigger>
                  <AccordionContent className="pt-1 pb-2 flex flex-col gap-1 max-h-48 overflow-y-auto">
                    {branches.map((b) => (
                      <button key={b.id} type="button" className={`text-left px-2 py-1.5 rounded text-xs transition-colors hover:bg-[var(--admin-hover-bg)] ${b.id === branchId ? "font-bold text-[var(--admin-accent)]" : "text-[var(--admin-text-main)]"}`} onClick={() => { setBranchId(b.id); setAccordionValue(""); if (errorMessage) setErrorMessage(null); }}>
                        {unitDisplayName(b)}
                      </button>
                    ))}
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}
          </div>

          <div className="issuer-field">
            <label htmlFor="ref-owner">{REFERRAL_UI_TEXT.issuerOwnerLabel}</label>
            <input id="ref-owner" placeholder={REFERRAL_UI_TEXT.issuerOwnerPlaceholder} value={ownerName} onChange={(e) => { setOwnerName(e.target.value); if (errorMessage) setErrorMessage(null); }} disabled={createMutation.isPending} maxLength={40} />
          </div>

          <div className="issuer-field">
            <label htmlFor="ref-phone">{REFERRAL_UI_TEXT.issuerPhoneLabel}</label>
            <input id="ref-phone" placeholder={REFERRAL_UI_TEXT.issuerPhonePlaceholder} value={phone} onChange={(e) => { setPhone(e.target.value); if (errorMessage) setErrorMessage(null); }} disabled={createMutation.isPending} maxLength={20} />
          </div>
        </div>

        {errorMessage && (
          <div className="issuer-error-banner" role="alert">
            <AlertCircle size={14} /> <span>{errorMessage}</span>
          </div>
        )}

        <div className="issuer-actions">
          <button type="submit" className="issuer-submit-btn" disabled={isSubmitDisabled}>
            {createMutation.isPending ? REFERRAL_UI_TEXT.issuerSubmitPending : REFERRAL_UI_TEXT.issuerSubmitBtn}
          </button>
        </div>
      </form>
    </div>
  );
}
