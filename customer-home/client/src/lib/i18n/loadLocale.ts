import { type LanguageCode } from "./languages";

const isTest = typeof process !== "undefined" && Boolean(process.env.NODE_ENV === "test" || process.env.VITEST);

const lazyLoaders = import.meta.glob<{ default: Record<string, string> }>("../../locales/*.json");
const eagerLoaders = isTest
  ? import.meta.glob<{ default: Record<string, string> }>("../../locales/*.json", { eager: true })
  : {};

const loadedLocales: Partial<Record<LanguageCode, Record<string, string>>> = {};

if (isTest) {
  for (const [filePath, mod] of Object.entries(eagerLoaders)) {
    const match = filePath.match(/([a-z]{2})\.json$/);
    if (match && match[1]) {
      loadedLocales[match[1] as LanguageCode] = (mod as { default: Record<string, string> }).default;
    }
  }
}

export async function loadLocale(lang: LanguageCode): Promise<Record<string, string> | null> {
  if (lang === "ko") return null;
  if (loadedLocales[lang]) {
    return loadedLocales[lang] ?? null;
  }
  const key = `../../locales/${lang}.json`;
  const loader = lazyLoaders[key];
  if (!loader) return null;
  try {
    const mod = await loader();
    loadedLocales[lang] = mod.default;
    return mod.default;
  } catch (err) {
    console.error(`Failed to load locale: ${lang}`, err);
    return null;
  }
}

export function getLoadedLocale(lang: LanguageCode): Record<string, string> | undefined {
  return loadedLocales[lang];
}
