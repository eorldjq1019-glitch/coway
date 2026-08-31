import { Globe } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import type { LanguageCode } from "@/lib/i18n/translations";
import "./LanguageSelector.css";

const LANG_OPTIONS: { code: LanguageCode; label: string }[] = [
  { code: "KO", label: "한국어" },
  { code: "EN", label: "EN" },
  { code: "ZH", label: "中文" },
  { code: "VI", label: "Tiếng Việt" },
];

export function LanguageSelector() {
  const { lang, setLanguage } = useI18n();

  return (
    <div className="language-selector-wrap">
      <Globe size={13} className="lang-globe-icon" />
      <div className="lang-buttons-row">
        {LANG_OPTIONS.map((opt) => (
          <button
            key={opt.code}
            type="button"
            className={`lang-btn ${lang === opt.code ? "active" : ""}`}
            onClick={() => setLanguage(opt.code)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
