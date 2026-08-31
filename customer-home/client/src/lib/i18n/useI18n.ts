import { useState, useEffect } from "react";
import { TRANSLATIONS, type LanguageCode, type TranslationDict } from "./translations";

const STORAGE_KEY = "coway_selected_lang";

export function useI18n() {
  const [lang, setLangState] = useState<LanguageCode>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(STORAGE_KEY) as LanguageCode;
      if (saved && (saved === "KO" || saved === "EN" || saved === "ZH" || saved === "VI")) {
        return saved;
      }
    }
    return "KO";
  });

  const setLanguage = (newLang: LanguageCode) => {
    setLangState(newLang);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, newLang);
    }
  };

  const t: TranslationDict = TRANSLATIONS[lang] || TRANSLATIONS.KO;

  return {
    lang,
    setLanguage,
    t,
  };
}
