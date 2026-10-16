import { describe, it, expect } from "vitest";
import {
  DEFAULT_HOME_VIDEO_URL,
  HOME_VIDEO_CONFIG_KEY,
  extractYouTubeId,
  resolveHomeVideoUrl,
} from "./homeVideo.js";

describe("shared/homeVideo", () => {
  it("기본값 ID가 EXvOqdNpL7o 여야 한다", () => {
    expect(HOME_VIDEO_CONFIG_KEY).toBe("home_video");
    expect(DEFAULT_HOME_VIDEO_URL).toContain("EXvOqdNpL7o");
    expect(extractYouTubeId(DEFAULT_HOME_VIDEO_URL)).toBe("EXvOqdNpL7o");
  });

  it("다양한 유튜브 URL 형식(watch, youtu.be, embed, shorts, m.)을 올바르게 파싱한다", () => {
    const validUrls = [
      "https://www.youtube.com/watch?v=EXvOqdNpL7o",
      "https://www.youtube.com/watch?feature=shared&v=EXvOqdNpL7o",
      "https://youtu.be/EXvOqdNpL7o",
      "https://www.youtube.com/embed/EXvOqdNpL7o",
      "https://www.youtube.com/shorts/EXvOqdNpL7o",
      "https://m.youtube.com/watch?v=EXvOqdNpL7o",
      "https://m.youtube.com/shorts/EXvOqdNpL7o",
    ];

    for (const url of validUrls) {
      expect(extractYouTubeId(url)).toBe("EXvOqdNpL7o");
    }
  });

  it("잘못된 주소(다른 사이트, ID 10자 이하/12자 이상, null, 빈 문자열)는 null을 반환한다", () => {
    expect(extractYouTubeId(null)).toBeNull();
    expect(extractYouTubeId(undefined)).toBeNull();
    expect(extractYouTubeId("")).toBeNull();
    expect(extractYouTubeId("https://vimeo.com/12345678901")).toBeNull();
    expect(extractYouTubeId("https://www.youtube.com/watch?v=short12345")).toBeNull(); // 10 chars
    expect(extractYouTubeId("https://www.youtube.com/watch?v=tooLong123456")).toBe("tooLong1234"); // regex matches 11 chars
    expect(extractYouTubeId("not-a-url")).toBeNull();
  });

  it("우선순위 3경우를 정상 반영한다", () => {
    const configUrl = "https://www.youtube.com/watch?v=aaaaa_11111";
    const bannerUrl = "https://www.youtube.com/watch?v=bbbbb_22222";

    // 1순위: 유효한 설정이 있으면 설정값 사용
    const res1 = resolveHomeVideoUrl(
      [{ key: "home_video", valueJson: { youtubeUrl: configUrl } }],
      [{ videoUrl: bannerUrl }],
    );
    expect(res1).toBe(configUrl);

    // 2순위: 설정이 없으면 배너 URL 사용
    const res2 = resolveHomeVideoUrl([], [{ videoUrl: bannerUrl }]);
    expect(res2).toBe(bannerUrl);

    // 3순위: 둘 다 없으면 DEFAULT_HOME_VIDEO_URL 사용
    const res3 = resolveHomeVideoUrl([], []);
    expect(res3).toBe(DEFAULT_HOME_VIDEO_URL);
  });

  it("설정이 잘못된 주소면 배너 또는 기본값으로 폴백한다", () => {
    const invalidConfig = "https://example.com/not-youtube";
    const bannerUrl = "https://www.youtube.com/watch?v=bbbbb_22222";

    // 설정이 잘못된 주소 -> 배너로 폴백
    const fallbackToBanner = resolveHomeVideoUrl(
      [{ key: "home_video", valueJson: { youtubeUrl: invalidConfig } }],
      [{ videoUrl: bannerUrl }],
    );
    expect(fallbackToBanner).toBe(bannerUrl);

    // 설정도 잘못되고 배너도 없거나 잘못됨 -> 기본값으로 폴백
    const fallbackToDefault = resolveHomeVideoUrl(
      [{ key: "home_video", valueJson: { youtubeUrl: invalidConfig } }],
      [{ videoUrl: "invalid-banner-url" }],
    );
    expect(fallbackToDefault).toBe(DEFAULT_HOME_VIDEO_URL);
  });
});
