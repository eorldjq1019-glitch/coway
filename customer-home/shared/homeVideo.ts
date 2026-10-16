export const DEFAULT_HOME_VIDEO_URL = "https://www.youtube.com/watch?v=EXvOqdNpL7o";
export const HOME_VIDEO_CONFIG_KEY = "home_video";

const YOUTUBE_REGEX =
  /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|m\.youtube\.com\/(?:watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/;

export function extractYouTubeId(url?: string | null): string | null {
  if (!url || typeof url !== "string") return null;
  const match = url.match(YOUTUBE_REGEX);
  return match ? match[1] : null;
}

export interface HomeVideoConfigLike {
  key?: string;
  valueJson?: unknown;
}

export interface HomeVideoBannerLike {
  videoUrl?: string | null;
  [key: string]: unknown;
}

export function resolveHomeVideoUrl(
  configs?: HomeVideoConfigLike[] | null,
  banners?: HomeVideoBannerLike[] | null,
): string {
  if (Array.isArray(configs)) {
    const configItem = configs.find((c) => c?.key === HOME_VIDEO_CONFIG_KEY);
    const val = configItem?.valueJson as { youtubeUrl?: string } | undefined;
    const urlFromConfig = val?.youtubeUrl;
    if (urlFromConfig && extractYouTubeId(urlFromConfig)) {
      return urlFromConfig;
    }
  }

  if (Array.isArray(banners) && banners.length > 0) {
    const bannerUrl = banners[0]?.videoUrl;
    if (bannerUrl && extractYouTubeId(bannerUrl)) {
      return bannerUrl;
    }
  }

  return DEFAULT_HOME_VIDEO_URL;
}
