import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { filterDetailImages, splitDetailImages, parseImageFilename } from "./detailImageFilter.mjs";

describe("detailImageFilter - 개별 규칙 및 사례", () => {
  it("화살표(prev, next, slide-prev, slide-next, arrow)를 제거한다", () => {
    const urls = [
      "https://example.com/prev.png",
      "https://example.com/slide-next-m.webp",
      "https://example.com/arrow.png",
      "https://example.com/sub/slide-prev.webp",
      "https://example.com/info-slimDesign-slide01.jpg",
    ];
    const { kept, removed } = filterDetailImages(urls);
    expect(kept).toEqual(["https://example.com/info-slimDesign-slide01.jpg"]);
    expect(removed).toHaveLength(4);
    expect(removed.map((r) => r.reason)).toEqual(["화살표", "화살표", "화살표", "화살표"]);
  });

  it("버튼(-btn, _btn, btn0N, modal-btn)을 제거한다 (원본이 목록에 있을 때)", () => {
    const urls = [
      "https://example.com/info-colorDesign-slide01.png", "https://example.com/info-colorDesign-slide01-btn.png",
      "https://example.com/close.png", "https://example.com/close_btn.png",
      "https://example.com/modal-img.png", "https://example.com/modal-btn.png",
      "https://example.com/slide01.png", "https://example.com/slide01-btn01.png",
      "https://example.com/normal-image.jpg",
    ];
    const { kept, removed } = filterDetailImages(urls);
    expect(kept).toEqual([
      "https://example.com/info-colorDesign-slide01.png",
      "https://example.com/close.png",
      "https://example.com/modal-img.png",
      "https://example.com/slide01.png",
      "https://example.com/normal-image.jpg",
    ]);
    expect(removed).toHaveLength(4);
    removed.forEach((r) => expect(r.reason).toBe("버튼"));
  });

  it("앱 배지(appstore, googleplay, app-store, play-store)를 제거한다", () => {
    const urls = [
      "https://example.com/appstore-googleplay.png",
      "https://example.com/badge-app-store.png",
      "https://example.com/btn-play-store.png",
      "https://example.com/normal.jpg",
    ];
    const { kept, removed } = filterDetailImages(urls);
    expect(kept).toEqual(["https://example.com/normal.jpg"]);
    // play-store와 btn이 겹칠 수 있으나 앱 배지/버튼 중 하나로 제거됨
    expect(removed.map((r) => r.url)).toContain("https://example.com/appstore-googleplay.png");
    expect(removed.find((r) => r.url.includes("appstore-googleplay"))?.reason).toBe("앱 배지");
  });

  it("작은 미리보기(-thum, -thumb, _thum): 원본이 목록에 있을 때만 제거하고 없으면 남긴다", () => {
    // 1. 원본 article-colorVariety-slide01.png 가 있는 경우 -> thumb 제거
    const withOriginal = [
      "https://example.com/article-colorVariety-slide01.png",
      "https://example.com/article-colorVariety-slide01-thumb.png",
    ];
    const res1 = filterDetailImages(withOriginal);
    expect(res1.kept).toEqual(["https://example.com/article-colorVariety-slide01.png"]);
    expect(res1.removed).toEqual([
      { url: "https://example.com/article-colorVariety-slide01-thumb.png", reason: "작은 미리보기" },
    ]);

    // 2. 원본이 없는 경우 -> thumb 남김
    const withoutOriginal = [
      "https://example.com/article-colorVariety-slide01-thumb.png",
    ];
    const res2 = filterDetailImages(withoutOriginal);
    expect(res2.kept).toEqual(["https://example.com/article-colorVariety-slide01-thumb.png"]);
    expect(res2.removed).toEqual([]);
  });

  it("모바일판(X-m.ext, X_m.ext): 같은 목록에 X.ext(확장자 무관)가 있으면 모바일 중복으로 제거", () => {
    // 1. 데스크톱판이 있는 경우 -> 모바일판 제거
    const withDesktop = [
      "https://example.com/point1-slide1.webp",
      "https://example.com/point1-slide1-m.webp",
    ];
    const res1 = filterDetailImages(withDesktop);
    expect(res1.kept).toEqual(["https://example.com/point1-slide1.webp"]);
    expect(res1.removed).toEqual([
      { url: "https://example.com/point1-slide1-m.webp", reason: "모바일 중복" },
    ]);

    // 2. 데스크톱판 없이 모바일판만 있는 경우 -> 남김
    const mobileOnly = [
      "https://example.com/point1-slide1-m.webp",
    ];
    const res2 = filterDetailImages(mobileOnly);
    expect(res2.kept).toEqual(["https://example.com/point1-slide1-m.webp"]);
    expect(res2.removed).toEqual([]);
  });

  it("아이콘(icon, ico_, ico-)을 제거한다", () => {
    const urls = [
      "https://example.com/icon-check.png",
      "https://example.com/ico_info.png",
      "https://example.com/ico-star.png",
      "https://example.com/photo.jpg",
    ];
    const { kept, removed } = filterDetailImages(urls);
    expect(kept).toEqual(["https://example.com/photo.jpg"]);
    expect(removed).toHaveLength(3);
    removed.forEach((r) => expect(r.reason).toBe("아이콘"));
  });

  it("정상 사진(info-slimDesign-slide01.jpg 등)은 유지되고 상대적 순서를 보존한다", () => {
    const urls = [
      "https://example.com/photo1.jpg",
      "https://example.com/prev.png",
      "https://example.com/info-slimDesign-slide01.jpg",
      "https://example.com/info-colorDesign-slide01.jpg",
      "https://example.com/info-colorDesign-slide01-btn.png",
      "https://example.com/photo2.jpg",
    ];
    const { kept, removed } = filterDetailImages(urls);
    expect(kept).toEqual([
      "https://example.com/photo1.jpg",
      "https://example.com/info-slimDesign-slide01.jpg",
      "https://example.com/info-colorDesign-slide01.jpg",
      "https://example.com/photo2.jpg",
    ]);
    expect(removed).toHaveLength(2);
  });

  it("버튼(IMG1 2차): 원본이 있을 때만 제외하고 원본 없으면 보존한다", () => {
    // 1) single-filterImage-modal-btn01 -> prefix single-filterImage-modal -> modal-img01 있음 -> 제외
    const ex1 = filterDetailImages([
      "https://example.com/single-filterImage-modal-img01.png",
      "https://example.com/single-filterImage-modal-btn01.png",
    ]);
    expect(ex1.kept).toEqual(["https://example.com/single-filterImage-modal-img01.png"]);
    expect(ex1.removed).toEqual([{ url: "https://example.com/single-filterImage-modal-btn01.png", reason: "버튼" }]);

    // 2) info-colorDesign-slide01-btn -> prefix info-colorDesign-slide01 -> slide01 있음 -> 제외
    const ex2 = filterDetailImages([
      "https://example.com/info-colorDesign-slide01.jpg",
      "https://example.com/info-colorDesign-slide01-btn.png",
    ]);
    expect(ex2.kept).toEqual(["https://example.com/info-colorDesign-slide01.jpg"]);
    expect(ex2.removed).toEqual([{ url: "https://example.com/info-colorDesign-slide01-btn.png", reason: "버튼" }]);

    // 3) article-circleLight-intro01-btn -> prefix article-circleLight-intro01 -> 없음 -> 남김
    const ex3 = filterDetailImages([
      "https://example.com/article-circleLight-intro01-btn.png",
      "https://example.com/article-puritymode-clean1.jpg",
    ]);
    expect(ex3.kept).toEqual([
      "https://example.com/article-circleLight-intro01-btn.png",
      "https://example.com/article-puritymode-clean1.jpg",
    ]);
    expect(ex3.removed).toEqual([]);

    // 4) 버튼만 있고 원본 없는 목록은 0장 제외
    const buttonsOnlyNoOriginals = [
      "https://example.com/article-circleLight-intro01-btn.png",
      "https://example.com/article-circleLight-intro02-btn.png",
      "https://example.com/article-circleLight-intro03-btn.png",
    ];
    const ex4 = filterDetailImages(buttonsOnlyNoOriginals);
    expect(ex4.kept).toEqual(buttonsOnlyNoOriginals);
    expect(ex4.removed).toEqual([]);
  });

  it("0장 보호: 모든 이미지가 제거 대상이면 원래 목록을 유지하고 경고한다", () => {
    const urls = [
      "https://example.com/prev.png",
      "https://example.com/next.png",
    ];
    const { kept, removed } = filterDetailImages(urls);
    expect(kept).toEqual(urls);
    expect(removed).toEqual([]);
  });

  it("빈 배열 입력 시 빈 결과를 안전하게 반환한다", () => {
    expect(filterDetailImages([])).toEqual({ kept: [], removed: [] });
    expect(filterDetailImages(null)).toEqual({ kept: [], removed: [] });
  });
});

describe("splitDetailImages - PC·모바일 분리 및 잡이미지 제거", () => {
  it("PC·모바일 짝: 데스크톱 이미지는 pc로, 모바일 이미지(-m, _m)는 mobile로 분리된다", () => {
    const urls = [
      "https://example.com/point1.webp",
      "https://example.com/point1-m.webp",
      "https://example.com/point2.png",
      "https://example.com/point2_m.png",
    ];
    const res = splitDetailImages(urls);
    expect(res.pc).toEqual(["https://example.com/point1.webp", "https://example.com/point2.png"]);
    expect(res.mobile).toEqual(["https://example.com/point1-m.webp", "https://example.com/point2_m.png"]);
    expect(res.removed).toEqual([]);
  });

  it("짝 없는 모바일 전용 그림 보존: PC판이 없어도 모바일 이미지는 mobile에 남긴다", () => {
    const urls = [
      "https://example.com/desktop-only.webp",
      "https://example.com/mobile-solo-m.webp",
      "https://example.com/another-m.png",
    ];
    const res = splitDetailImages(urls);
    expect(res.pc).toEqual([
      "https://example.com/desktop-only.webp",
      "https://example.com/mobile-solo-m.webp",
      "https://example.com/another-m.png",
    ]);
    expect(res.mobile).toEqual([
      "https://example.com/desktop-only.webp",
      "https://example.com/mobile-solo-m.webp",
      "https://example.com/another-m.png",
    ]);
    expect(res.removed).toEqual([]);
  });

  it("잡이미지 사유별 제외: 화살표·버튼·앱배지·작은미리보기·아이콘이 removed로 분류된다", () => {
    const urls = [
      "https://example.com/prev.png", // 화살표
      "https://example.com/hero.png",
      "https://example.com/hero-btn.png", // 버튼
      "https://example.com/appstore.png", // 앱 배지
      "https://example.com/hero-thumb.png", // 작은 미리보기
      "https://example.com/icon-check.png", // 아이콘
      "https://example.com/hero-m.png", // 모바일
    ];
    const res = splitDetailImages(urls);
    expect(res.pc).toEqual(["https://example.com/hero.png"]);
    expect(res.mobile).toEqual(["https://example.com/hero-m.png"]);
    expect(res.removed).toHaveLength(5);
    const reasons = res.removed.map((r) => r.reason);
    expect(reasons).toContain("화살표");
    expect(reasons).toContain("버튼");
    expect(reasons).toContain("앱 배지");
    expect(reasons).toContain("작은 미리보기");
    expect(reasons).toContain("아이콘");
  });

  it("순서 유지: 원래 목록에서의 순서가 pc와 mobile 각각 보존된다", () => {
    const urls = [
      "https://example.com/pc-1.jpg",
      "https://example.com/pc-1-m.jpg",
      "https://example.com/pc-2.jpg",
      "https://example.com/pc-2-m.jpg",
      "https://example.com/pc-3.jpg",
    ];
    const res = splitDetailImages(urls);
    expect(res.pc).toEqual([
      "https://example.com/pc-1.jpg",
      "https://example.com/pc-2.jpg",
      "https://example.com/pc-3.jpg",
    ]);
    expect(res.mobile).toEqual([
      "https://example.com/pc-1-m.jpg",
      "https://example.com/pc-2-m.jpg",
      "https://example.com/pc-3.jpg",
    ]);
  });

  it("짝 3·PC 전용 2·모바일 전용 1 섞인 목록: mobile 길이·순서 정확, 어느 구간도 누락 없음", () => {
    const urls = [
      "https://example.com/sec1.jpg",
      "https://example.com/sec1-m.jpg",
      "https://example.com/sec2-pc-only.jpg",
      "https://example.com/sec3.jpg",
      "https://example.com/sec3-m.jpg",
      "https://example.com/sec4-mobile-only-m.jpg",
      "https://example.com/sec5.jpg",
      "https://example.com/sec5-m.jpg",
      "https://example.com/sec6-pc-only.jpg",
    ];
    const res = splitDetailImages(urls);
    expect(res.pc).toHaveLength(6);
    expect(res.mobile).toHaveLength(6);
    expect(res.pc).toEqual([
      "https://example.com/sec1.jpg",
      "https://example.com/sec2-pc-only.jpg",
      "https://example.com/sec3.jpg",
      "https://example.com/sec4-mobile-only-m.jpg",
      "https://example.com/sec5.jpg",
      "https://example.com/sec6-pc-only.jpg",
    ]);
    expect(res.mobile).toEqual([
      "https://example.com/sec1-m.jpg",
      "https://example.com/sec2-pc-only.jpg",
      "https://example.com/sec3-m.jpg",
      "https://example.com/sec4-mobile-only-m.jpg",
      "https://example.com/sec5-m.jpg",
      "https://example.com/sec6-pc-only.jpg",
    ]);
    expect(res.removed).toEqual([]);
  });

  it("m_ 접두어 짝 3·PC 전용 1·m_ 전용 1 섞인 목록: m_ 접두어 인식 및 같은 폴더 짝 매칭", () => {
    const urls = [
      "https://example.com/dir1/detail1.png",
      "https://example.com/dir1/m_detail1.png",
      "https://example.com/dir1/detail2.png",
      "https://example.com/dir1/m_detail2.png",
      "https://example.com/dir1/detail3.png",
      "https://example.com/dir1/m_detail3.png",
      "https://example.com/dir1/pc_only.png",
      "https://example.com/dir1/m_mobile_only.png",
    ];
    const res = splitDetailImages(urls);
    expect(res.pc).toHaveLength(5);
    expect(res.mobile).toHaveLength(5);
    expect(res.pc).toEqual([
      "https://example.com/dir1/detail1.png",
      "https://example.com/dir1/detail2.png",
      "https://example.com/dir1/detail3.png",
      "https://example.com/dir1/pc_only.png",
      "https://example.com/dir1/m_mobile_only.png",
    ]);
    expect(res.mobile).toEqual([
      "https://example.com/dir1/m_detail1.png",
      "https://example.com/dir1/m_detail2.png",
      "https://example.com/dir1/m_detail3.png",
      "https://example.com/dir1/pc_only.png",
      "https://example.com/dir1/m_mobile_only.png",
    ]);
    expect(res.removed).toEqual([]);
  });

  it("pc 빈 경우: 모바일 이미지만 있으면 pc = mobile로 대체(PC 화면이 비지 않게)", () => {
    const urls = [
      "https://example.com/point1-m.webp",
      "https://example.com/point2-m.webp",
    ];
    const res = splitDetailImages(urls);
    expect(res.pc).toEqual([
      "https://example.com/point1-m.webp",
      "https://example.com/point2-m.webp",
    ]);
    expect(res.mobile).toEqual([
      "https://example.com/point1-m.webp",
      "https://example.com/point2-m.webp",
    ]);
    expect(res.removed).toEqual([]);
  });

  it("mobile 빈 경우: 모바일 이미지가 없으면 mobile은 빈 배열 반환", () => {
    const urls = [
      "https://example.com/point1.webp",
      "https://example.com/point2.webp",
    ];
    const res = splitDetailImages(urls);
    expect(res.pc).toEqual([
      "https://example.com/point1.webp",
      "https://example.com/point2.webp",
    ]);
    expect(res.mobile).toEqual([]);
  });

  it("빈 배열 및 null 안전 반환", () => {
    expect(splitDetailImages([])).toEqual({ pc: [], mobile: [], removed: [] });
    expect(splitDetailImages(null)).toEqual({ pc: [], mobile: [], removed: [] });
  });
});

describe("clean-detail-images CLI", () => {
  it("--apply 가 --backup 없으면 거부(exit code 1)한다 (부수효과 0)", () => {
    const scriptPath = path.resolve(__dirname, "clean-detail-images.mjs");
    const res = spawnSync("node", [scriptPath, "--apply"], { encoding: "utf8" });
    expect(res.status).toBe(1);
    expect(res.stderr).toContain("--backup");
  });
});
