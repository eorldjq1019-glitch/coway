import { describe, it, expect } from "vitest";
import {
  isExcludedUrl,
  extractDetailFromHtml,
  extractDetailFromApi,
} from "./extractDetail.mjs";

describe("extractDetail", () => {
  it("CSS 따옴표 및 괄호 포함 폴더 경로 정상 추출", () => {
    const html = `
      <style>
        .box1 { background: url("https://example.com/upload/2023/PROD(1)/detail1.jpg"); }
        .box2 { background: url('https://example.com/upload/2023/PROD(5)/detail2.png'); }
        .box3 { background: url(https://example.com/upload/2023/plain/detail3.webp); }
      </style>
    `;
    const res = extractDetailFromHtml(html);
    expect(res).toEqual([
      "https://example.com/upload/2023/PROD(1)/detail1.jpg",
      "https://example.com/upload/2023/PROD(5)/detail2.png",
      "https://example.com/upload/2023/plain/detail3.webp",
    ]);
  });

  it("HTML 에 나온 순서대로 img 와 CSS 를 추출한다 (style 먼저 vs img 먼저)", () => {
    // style 먼저
    const html1 = `
      <style>.a { background: url("https://example.com/style_first.jpg"); }</style>
      <div><img src="https://example.com/img_second.jpg" alt="test"></div>
    `;
    expect(extractDetailFromHtml(html1)).toEqual([
      "https://example.com/style_first.jpg",
      "https://example.com/img_second.jpg",
    ]);

    // img 먼저
    const html2 = `
      <div><img src="https://example.com/img_first.jpg" alt="test"></div>
      <style>.b { background: url("https://example.com/style_second.jpg"); }</style>
    `;
    expect(extractDetailFromHtml(html2)).toEqual([
      "https://example.com/img_first.jpg",
      "https://example.com/style_second.jpg",
    ]);
  });

  it("상대경로·JS 조각·bg_info·award 및 기존 제외어는 제외한다", () => {
    const html = `
      <style>
        .valid { background: url("https://example.com/contents/detail_pc.jpg"); }
        .rel1 { background: url("/static/front/img.png"); }
        .rel2 { background: url("//mall.cowaystatic.com/img.png"); }
        .js { background: url('https://example.com/' + prdno + '.png'); }
        .js2 { background: url('https://example.com/$var.png'); }
        .bg_info { background: url("https://example.com/bg_info_top.jpg"); }
        .award1 { background: url("https://example.com/foot_award_icon_KCSI.png"); }
        .icon { background: url("https://example.com/ico_check.png"); }
        .logo { background: url("https://example.com/logo.png"); }
        .banner { background: url("https://example.com/banner_top.png"); }
        .btn { background: url("https://example.com/btn_close.png"); }
        .arrow { background: url("https://example.com/arrow_prev.png"); }
      </style>
      <img src="https://example.com/contents/detail_m.jpg">
      <img src="https://example.com/award_medal.png">
      <img src="https://example.com/button_submit.png">
    `;
    const res = extractDetailFromHtml(html);
    expect(res).toEqual([
      "https://example.com/contents/detail_pc.jpg",
      "https://example.com/contents/detail_m.jpg",
    ]);
  });

  it("중복된 URL 은 처음 나온 것만 유지한다", () => {
    const html = `
      <style>
        .a { background: url("https://example.com/dup.jpg"); }
      </style>
      <img src="https://example.com/dup.jpg">
      <img src="https://example.com/unique.jpg">
    `;
    const res = extractDetailFromHtml(html);
    expect(res).toEqual([
      "https://example.com/dup.jpg",
      "https://example.com/unique.jpg",
    ]);
  });

  it("빈 pdphtml 또는 비정상 입력은 빈 배열을 반환한다", () => {
    expect(extractDetailFromHtml("")).toEqual([]);
    expect(extractDetailFromHtml("   ")).toEqual([]);
    expect(extractDetailFromHtml(null)).toEqual([]);
    expect(extractDetailFromHtml(undefined)).toEqual([]);

    expect(extractDetailFromApi(null)).toEqual([]);
    expect(extractDetailFromApi({})).toEqual([]);
    expect(extractDetailFromApi({ obj: {} })).toEqual([]);
    expect(extractDetailFromApi({ obj: { compProductList: [] } })).toEqual([]);
    expect(extractDetailFromApi({ obj: { compProductList: [{ lpList: [] }] } })).toEqual([]);
    expect(extractDetailFromApi({ obj: { compProductList: [{ lpList: [{ pdphtml: "" }] }] } })).toEqual([]);
  });

  it("extractDetailFromApi: compProductList[0].lpList 중 pdphtml 이 있는 첫 항목을 파싱한다", () => {
    const apiJson = {
      obj: {
        compProductList: [
          {
            lpList: [
              { pdphtml: "" },
              {
                pdphtml: `<style>.x { background: url("https://example.com/pdp.jpg"); }</style>`,
              },
              {
                pdphtml: `<style>.y { background: url("https://example.com/ignored.jpg"); }</style>`,
              },
            ],
          },
        ],
      },
    };
    const res = extractDetailFromApi(apiJson);
    expect(res).toEqual(["https://example.com/pdp.jpg"]);
  });
});
