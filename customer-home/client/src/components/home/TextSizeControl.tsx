import { Minus, Plus } from "lucide-react";
import { useTextScale } from "@/hooks/useTextScale";
import { useI18n } from "@/lib/i18n/useI18n";

export function TextSizeControl() {
  const { t } = useI18n();
  const { increase, decrease, canIncrease, canDecrease } = useTextScale();
  return (
    <div className="text-size-control" role="group" aria-label={t("a11y.textSize.controlGroup")}>
      <button type="button" onClick={decrease} disabled={!canDecrease} aria-label={t("a11y.textSize.decrease")}>
        <Minus size={13} />
      </button>
      <span aria-hidden="true">가</span>
      <button type="button" onClick={increase} disabled={!canIncrease} aria-label={t("a11y.textSize.increase")}>
        <Plus size={13} />
      </button>
    </div>
  );
}
