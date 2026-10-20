import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { LANGUAGES, type LanguageCode } from "./languages";
import { SEO_META } from "./seoMeta";
import { loadLocale, getLoadedLocale } from "./loadLocale";
import ko from "@/locales/ko.json";

export type TranslationDict = typeof ko;
export type TranslateFn = (
  key: string,
  vars?: Record<string, string | number> & { defaultValue?: string }
) => string;

const STATIC_KO_DICT: Record<string, string> = ko;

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
  return template.replace(/\{\{(\w+)\}\}|\{(\w+)\}/g, (match, doubleKey, singleKey) => {
    const paramKey = doubleKey ?? singleKey;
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
  const currentDict =
    (overrideDicts && overrideDicts[lang]) ||
    (lang === "ko" ? STATIC_KO_DICT : getLoadedLocale(lang)) ||
    STATIC_KO_DICT;
  const koDict = (overrideDicts && overrideDicts.ko) || STATIC_KO_DICT;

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
  const [loadedLangDict, setLoadedLangDict] = useState<Record<string, string> | undefined>(() =>
    lang === "ko" ? STATIC_KO_DICT : getLoadedLocale(lang)
  );

  useEffect(() => {
    if (lang === "ko") {
      setLoadedLangDict(STATIC_KO_DICT);
      return;
    }
    const cached = getLoadedLocale(lang);
    if (cached) {
      setLoadedLangDict(cached);
      return;
    }
    let isCancelled = false;
    loadLocale(lang).then((dict) => {
      if (!isCancelled && dict) {
        setLoadedLangDict(dict);
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [lang]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      if (document.documentElement.dataset.titleOwner === "store") return;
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
    return createTranslateFn(lang, loadedLangDict ? { [lang]: loadedLangDict } : undefined);
  }, [lang, loadedLangDict]);

  return {
    lang,
    setLanguage,
    t,
  };
}
