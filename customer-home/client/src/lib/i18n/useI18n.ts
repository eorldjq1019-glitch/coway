import { useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { LANGUAGES, type LanguageCode } from "./languages";
import { SEO_META } from "./seoMeta";

import ko from "@/locales/ko.json";
import en from "@/locales/en.json";
import ms from "@/locales/ms.json";
import th from "@/locales/th.json";
import id from "@/locales/id.json";
import vi from "@/locales/vi.json";
import zh from "@/locales/zh.json";
import ja from "@/locales/ja.json";

export type TranslationDict = typeof ko;
export type TranslateFn = (
  key: string,
  vars?: Record<string, string | number> & { defaultValue?: string }
) => string;

const DICTIONARY: Record<LanguageCode, Record<string, string>> = {
  ko,
  en,
  ms,
  th,
  id,
  vi,
  zh,
  ja,
};

export function detectLanguageFromPath(pathname?: string): LanguageCode {
  let targetPath = pathname;
  if (!targetPath && typeof window !== "undefined") {
    targetPath = window.location.pathname;
  }
  if (!targetPath) return "ko";
  const segment = targetPath.split("/")[1]?.toLowerCase();
  const found = LANGUAGES.find((l) => l.code === segment);
  return found ? found.code : "ko";
}

export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, paramKey) => {
    if (Object.prototype.hasOwnProperty.call(vars, paramKey) && vars[paramKey] !== undefined) {
      return String(vars[paramKey]);
    }
    return match;
  });
}


export function createTranslateFn(
  lang: LanguageCode,
  overrideDicts?: Partial<Record<LanguageCode, Record<string, string>>>
): TranslateFn {
  const currentDict = (overrideDicts && overrideDicts[lang]) || DICTIONARY[lang] || DICTIONARY.ko;
  const koDict = (overrideDicts && overrideDicts.ko) || (DICTIONARY.ko as Record<string, string>);

  return (key: string, vars?: Record<string, string | number> & { defaultValue?: string }): string => {
    const { defaultValue, ...cleanVars } = vars || {};

    const val = currentDict[key];
    if (val !== undefined && val !== "") {
      return interpolate(val, cleanVars);
    }

    const koVal = koDict[key];
    if (koVal !== undefined && koVal !== "") {
      if (import.meta.env.DEV && lang !== "ko") {
        console.warn(`[i18n] Missing translation key "${key}" for lang "${lang}", falling back to KO.`);
      }
      return interpolate(koVal, cleanVars);
    }

    if (import.meta.env.DEV) {
      const suffix = typeof defaultValue === "string" ? " (defaultValue 사용)" : "";
      console.warn(`[i18n] Missing translation key "${key}" for lang "${lang}"${suffix}.`);
    }

    if (typeof defaultValue === "string") {
      return defaultValue;
    }

    return key;
  };
}

export function useI18n() {
  const [location, setLocation] = useLocation();
  const lang = useMemo(() => detectLanguageFromPath(location), [location]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      // UX용 브라우저 탭 제목 갱신 (SEO용 메타 태그는 정적 셸에서 제공됨)
      document.title = SEO_META[lang]?.title || SEO_META.ko.title;
    }
  }, [lang]);

  const setLanguage = (newLang: LanguageCode | string) => {
    const normalized = newLang.toLowerCase() as LanguageCode;
    const target = LANGUAGES.some((l) => l.code === normalized) ? normalized : "ko";

    const segments = location.split("/").filter(Boolean);
    const firstSeg = segments[0]?.toLowerCase();
    const isLangSeg = LANGUAGES.some((l) => l.code === firstSeg);

    const remainingPath = isLangSeg
      ? "/" + segments.slice(1).join("/")
      : "/" + segments.join("/");

    const cleanPath = remainingPath === "//" ? "/" : remainingPath;
    const searchStr = typeof window !== "undefined" ? window.location.search : "";

    let nextUrl = "";
    if (target === "ko") {
      nextUrl = cleanPath + searchStr;
    } else {
      nextUrl = `/${target}${cleanPath === "/" ? "" : cleanPath}${searchStr}`;
    }

    setLocation(nextUrl);
  };

  const t: TranslateFn = useMemo(() => {
    return createTranslateFn(lang);
  }, [lang]);

  return {
    lang,
    setLanguage,
    t,
  };
}

