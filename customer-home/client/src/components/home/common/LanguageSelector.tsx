import { useState, useEffect, useRef } from "react";
import { Globe, ChevronDown, Check } from "lucide-react";
import { LANGUAGES, type LanguageCode } from "@/lib/i18n/languages";
import { useI18n } from "@/lib/i18n/useI18n";
import "./LanguageSelector.css";

export function LanguageSelector() {
  const { lang, setLanguage, t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentLangObj = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (code: LanguageCode) => {
    setLanguage(code);
    setIsOpen(false);
  };

  return (
    <div className="language-selector-container" ref={containerRef}>
      <button
        type="button"
        className="lang-selector-trigger"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={t("a11y.language.select")}
      >
        <Globe size={13} className="lang-globe-icon" />
        <span className="lang-current-label">{currentLangObj.label}</span>
        <ChevronDown size={12} className={`lang-chevron-icon ${isOpen ? "open" : ""}`} />
      </button>

      {isOpen && (
        <ul
          className="lang-dropdown-menu"
          role="listbox"
          aria-label={t("a11y.language.list")}
        >
          {LANGUAGES.map((opt) => (
            <li key={opt.code} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={lang === opt.code}
                className={`lang-option-btn ${lang === opt.code ? "active" : ""}`}
                onClick={() => handleSelect(opt.code)}
              >
                <span>{opt.label}</span>
                {lang === opt.code && <Check size={13} className="lang-check-icon" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
