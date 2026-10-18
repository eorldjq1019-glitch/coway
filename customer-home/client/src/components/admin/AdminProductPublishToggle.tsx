import { useI18n } from "@/lib/i18n/useI18n";

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function AdminProductPublishToggle({ checked, onChange, disabled = false }: Props) {
  const { t } = useI18n();
  const label = checked
    ? (t("admin.productForm.publishActive") || "고객 화면 공개 중")
    : (t("admin.productForm.publishInactive") || "비공개");

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-semibold transition-colors min-h-[44px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        checked
          ? "bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950 dark:border-emerald-700 dark:text-emerald-200"
          : "bg-muted/50 border-muted text-muted-foreground"
      }`}
    >
      <span
        className={`w-3.5 h-3.5 rounded-full transition-colors ${
          checked ? "bg-emerald-500" : "bg-muted-foreground/40"
        }`}
        aria-hidden="true"
      />
      <span>{label}</span>
    </button>
  );
}
