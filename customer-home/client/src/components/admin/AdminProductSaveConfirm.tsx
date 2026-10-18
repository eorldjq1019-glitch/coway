import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/useI18n";

interface Props {
  isOpen: boolean;
  changes: string[];
  isSubmitting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AdminProductSaveConfirm({
  isOpen,
  changes,
  isSubmitting,
  onConfirm,
  onCancel,
}: Props) {
  const { t } = useI18n();
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="bg-background rounded-lg shadow-lg border max-w-md w-full p-6 space-y-4">
        <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <h3 id="confirm-dialog-title" className="text-base font-bold text-foreground">
            {t("admin.productForm.saveConfirmTitle") || "고객 화면에 바로 반영됩니다"}
          </h3>
        </div>

        <p className="text-xs text-muted-foreground">
          {t("admin.productForm.saveConfirmDesc") ||
            "현재 공개 중이거나 공개로 설정된 제품입니다. 아래 변경 항목을 확인해 주세요."}
        </p>

        <div className="bg-muted/40 rounded-md p-3 border text-xs space-y-1 max-h-48 overflow-y-auto">
          <div className="font-semibold text-foreground mb-1">
            {t("admin.productForm.changedItems") || "바뀐 항목"} ({changes.length}개):
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
            {changes.map((item, idx) => (
              <li key={idx} className="text-foreground font-medium">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            {t("admin.productForm.cancel") || "취소"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onConfirm}
            disabled={isSubmitting}
          >
            {isSubmitting
              ? t("admin.productForm.saving") || "저장 중..."
              : t("admin.productForm.apply") || "반영"}
          </Button>
        </div>
      </div>
    </div>
  );
}
