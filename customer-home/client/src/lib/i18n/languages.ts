export type LanguageCode = "ko" | "en" | "ms" | "th" | "id" | "vi" | "zh" | "ja";

export interface LanguageConfig {
  code: LanguageCode;
  label: string;
  ogLocale: string;
}

export const LANGUAGES: LanguageConfig[] = [
  { code: "ko", label: "한국어", ogLocale: "ko_KR" },
  { code: "en", label: "EN", ogLocale: "en_US" },
  { code: "ms", label: "Bahasa Melayu", ogLocale: "ms_MY" },
  { code: "th", label: "ไทย", ogLocale: "th_TH" },
  { code: "id", label: "Bahasa Indonesia", ogLocale: "id_ID" },
  { code: "vi", label: "Tiếng Việt", ogLocale: "vi_VN" },
  { code: "zh", label: "中文", ogLocale: "zh_CN" },
  { code: "ja", label: "日本語", ogLocale: "ja_JP" },
];
