import { Globe } from "lucide-react";
import { useLocation } from "wouter";
import { LANGUAGES, type LanguageCode } from "@/lib/i18n/languages";
import { useI18n } from "@/lib/i18n/useI18n";
import "./LanguageSelector.css";

export function LanguageSelector() {
  const { lang, setLanguage } = useI18n();
  const [location, setLocation] = useLocation();

  const handleLanguageChange = (newCode: LanguageCode) => {
    setLanguage(newCode);

    // URL 경로에서 언어 세그먼트 교체
    const segments = location.split("/").filter(Boolean);
    const firstSeg = segments[0]?.toLowerCase();
    const isLangSeg = LANGUAGES.some((l) => l.code === firstSeg);

    const remainingPath = isLangSeg
      ? "/" + segments.slice(1).join("/")
      : "/" + segments.join("/");

    const cleanPath = remainingPath === "//" ? "/" : remainingPath;
    const searchStr = typeof window !== "undefined" ? window.location.search : "";

    let nextUrl = "";
    if (newCode === "ko") {
      nextUrl = cleanPath + searchStr;
    } else {
      nextUrl = `/${newCode}${cleanPath === "/" ? "" : cleanPath}${searchStr}`;
    }

    setLocation(nextUrl);
  };

  return (
    <div className="language-selector-wrap">
      <Globe size={13} className="lang-globe-icon" />
      <div className="lang-buttons-row">
        {LANGUAGES.map((opt) => (
          <button
            key={opt.code}
            type="button"
            className={`lang-btn ${lang === opt.code ? "active" : ""}`}
            onClick={() => handleLanguageChange(opt.code)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
