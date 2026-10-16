import { useState, useEffect } from "react";

export type MessageTemplateItem = {
  id: string;
  templateKey: string;
  name: string;
  channel: "sms" | "kakao";
  body: string;
  enabled: boolean;
};

export function MessageTemplateCard({
  template,
  onSave,
  saving,
}: {
  template: MessageTemplateItem;
  onSave: (input: {
    templateKey: string;
    name: string;
    channel: "sms" | "kakao";
    body: string;
    enabled: boolean;
  }) => void;
  saving?: boolean;
}) {
  const [bodyText, setBodyText] = useState(template.body);
  useEffect(() => { setBodyText(template.body); }, [template.body]);

  const handleSave = () => {
    onSave({
      templateKey: template.templateKey,
      name: template.name,
      channel: template.channel,
      body: bodyText,
      enabled: template.enabled,
    });
  };

  return (
    <article className="template-card">
      <div className="template-card-header">
        <strong style={{ color: "var(--admin-text-main)" }}>{template.name}</strong>
        <small>
          {template.templateKey} · {template.channel === "sms" ? "문자" : "카카오"}
        </small>
      </div>
      <textarea
        value={bodyText}
        disabled={saving}
        onChange={(e) => setBodyText(e.target.value)}
        onBlur={() => {
          if (bodyText !== template.body) {
            handleSave();
          }
        }}
      />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "0.5rem" }}>
        <label style={{ fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--admin-text-main)" }}>
          <input
            type="checkbox"
            checked={template.enabled}
            disabled={saving}
            onChange={(event) =>
              onSave({
                templateKey: template.templateKey,
                name: template.name,
                channel: template.channel,
                body: bodyText,
                enabled: event.target.checked,
              })
            }
          />
          자동 발송 활성화
        </label>
        <button
          type="button"
          disabled={saving || bodyText === template.body}
          onClick={handleSave}
          style={{ fontSize: "0.8rem", padding: "0.25rem 0.6rem", borderRadius: "4px" }}
        >
          {saving ? "저장 중..." : "저장"}
        </button>
      </div>
    </article>
  );
}
