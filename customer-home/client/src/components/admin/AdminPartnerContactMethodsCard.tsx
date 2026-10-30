import React, { useState } from "react";

type ContactMethod = "전화" | "문자 메시지" | "카카오톡";

interface AdminPartnerContactMethodsCardProps {
  applyContactMethods: ContactMethod[];
  onChangeContactMethods: (methods: ContactMethod[]) => void;
}

const ALL_METHODS: readonly ContactMethod[] = ["전화", "문자 메시지", "카카오톡"];

export function AdminPartnerContactMethodsCard({
  applyContactMethods,
  onChangeContactMethods,
}: AdminPartnerContactMethodsCardProps) {
  const [warning, setWarning] = useState<string | null>(null);

  const handleToggle = (method: ContactMethod) => {
    if (applyContactMethods.includes(method)) {
      if (applyContactMethods.length <= 1) {
        setWarning("연락 방법은 최소 1개를 켜 두어야 합니다.");
        return;
      }
      setWarning(null);
      const next = ALL_METHODS.filter((m) => m !== method && applyContactMethods.includes(m));
      onChangeContactMethods(next);
    } else {
      setWarning(null);
      const next = ALL_METHODS.filter((m) => m === method || applyContactMethods.includes(m));
      onChangeContactMethods(next);
    }
  };

  return (
    <section className="partner-section">
      <h2>신청 화면 연락 방법</h2>
      <p style={{ fontSize: "0.82rem", color: "var(--admin-text-muted, #5f5f5f)", marginTop: "0.25rem", marginBottom: "0.75rem" }}>
        끈 방법은 신청 화면에서 보이지 않고 선택할 수 없습니다. 최소 1개는 켜 두세요.
      </p>
      {warning && (
        <p style={{ fontSize: "0.82rem", color: "var(--admin-danger, #ef4444)", marginBottom: "0.5rem" }} role="alert">
          {warning}
        </p>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.8rem", alignItems: "center" }}>
        {ALL_METHODS.map((method) => {
          const isChecked = applyContactMethods.includes(method);
          return (
            <label
              key={method}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                fontSize: "0.85rem",
                cursor: "pointer",
                padding: "0.35rem 0.65rem",
                borderRadius: "6px",
                border: "1px solid var(--admin-card-border)",
                background: isChecked ? "var(--admin-accent-soft, rgba(59, 130, 246, 0.1))" : "var(--admin-card)",
                fontWeight: isChecked ? 600 : 400,
                color: isChecked ? "var(--admin-accent, #2563eb)" : "var(--admin-text-main)",
              }}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => handleToggle(method)}
                aria-label={method}
              />
              <span>{method}</span>
            </label>
          );
        })}
      </div>
    </section>
  );
}
export default AdminPartnerContactMethodsCard;
