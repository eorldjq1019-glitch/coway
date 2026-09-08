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
}: {
  template: MessageTemplateItem;
  onSave: (input: {
    templateKey: string;
    name: string;
    channel: "sms" | "kakao";
    body: string;
    enabled: boolean;
  }) => void;
}) {
  return (
    <article className="template-card">
      <div className="template-card-header">
        <strong style={{ color: "var(--admin-text-main)" }}>{template.name}</strong>
        <small>
          {template.templateKey} · {template.channel === "sms" ? "문자" : "카카오"}
        </small>
      </div>
      <textarea
        defaultValue={template.body}
        onBlur={(event) => {
          if (event.target.value !== template.body) {
            onSave({
              templateKey: template.templateKey,
              name: template.name,
              channel: template.channel,
              body: event.target.value,
              enabled: template.enabled,
            });
          }
        }}
      />
      <label style={{ fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--admin-text-main)" }}>
        <input
          type="checkbox"
          checked={template.enabled}
          onChange={(event) =>
            onSave({
              templateKey: template.templateKey,
              name: template.name,
              channel: template.channel,
              body: template.body,
              enabled: event.target.checked,
            })
          }
        />
        자동 발송 활성화
      </label>
    </article>
  );
}
