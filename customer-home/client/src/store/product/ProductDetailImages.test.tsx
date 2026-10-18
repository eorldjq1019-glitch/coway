// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ProductDetailImages } from "./ProductDetailImages";
import { STORE_TEXT } from "../storeTexts";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("ProductDetailImages", () => {
  it("PC 및 모바일 목록 분리 렌더: 모바일은 md:hidden, PC는 hidden md:flex", () => {
    const pcImages = ["https://cdn.coway.test/pc-1.webp", "https://cdn.coway.test/pc-2.webp"];
    const mobileImages = ["https://cdn.coway.test/m-1.webp", "https://cdn.coway.test/m-2.webp"];

    render(
      <ProductDetailImages
        detailImages={pcImages}
        detailImagesMobile={mobileImages}
      />
    );

    const mobileContainer = screen.getByTestId("detail-images-mobile");
    const desktopContainer = screen.getByTestId("detail-images-desktop");

    expect(mobileContainer.className).toContain("md:hidden");
    expect(desktopContainer.className).toContain("hidden md:flex");

    const mobileImgs = mobileContainer.querySelectorAll("img");
    expect(mobileImgs).toHaveLength(2);
    expect(mobileImgs[0].getAttribute("src")).toBe("https://cdn.coway.test/m-1.webp");

    const desktopImgs = desktopContainer.querySelectorAll("img");
    expect(desktopImgs).toHaveLength(2);
    expect(desktopImgs[0].getAttribute("src")).toBe("https://cdn.coway.test/pc-1.webp");
  });

  it("모바일 이미지가 비어 있으면 PC 이미지를 모바일 뷰에서도 대체 사용한다", () => {
    const pcImages = ["https://cdn.coway.test/only-pc.webp"];

    render(
      <ProductDetailImages
        detailImages={pcImages}
        detailImagesMobile={[]}
      />
    );

    const mobileContainer = screen.getByTestId("detail-images-mobile");
    const mobileImgs = mobileContainer.querySelectorAll("img");
    expect(mobileImgs).toHaveLength(1);
    expect(mobileImgs[0].getAttribute("src")).toBe("https://cdn.coway.test/only-pc.webp");
  });

  it("이미지가 없고 detailsHtml 이 있으면 HTML 콘텐츠를 렌더한다", () => {
    render(
      <ProductDetailImages
        detailImages={[]}
        detailImagesMobile={[]}
        detailsHtml="<p>상세 설명 내용</p>"
      />
    );

    expect(screen.getByText("상세 설명 내용")).toBeTruthy();
    expect(screen.queryByTestId("detail-images-mobile")).toBeNull();
  });

  it("이미지와 detailsHtml 이 모두 없으면 emptyDetailInfo 안내 문구를 표시한다", () => {
    render(
      <ProductDetailImages
        detailImages={[]}
        detailImagesMobile={[]}
      />
    );

    expect(screen.getByText(STORE_TEXT.emptyDetailInfo)).toBeTruthy();
  });

  it("펼치기 및 접기 버튼 클릭 시 max-h 클래스가 토글된다", () => {
    const pcImages = ["https://cdn.coway.test/img1.webp"];

    const { container } = render(
      <ProductDetailImages
        detailImages={pcImages}
        detailImagesMobile={[]}
      />
    );

    const expandableBox = container.firstChild?.firstChild as HTMLElement;
    expect(expandableBox.className).toContain("max-h-[1200px]");

    const expandBtn = screen.getByText(STORE_TEXT.expandDetail);
    fireEvent.click(expandBtn);

    expect(expandableBox.className).toContain("max-h-none");

    const foldBtn = screen.getByText(STORE_TEXT.foldDetail);
    fireEvent.click(foldBtn);

    expect(expandableBox.className).toContain("max-h-[1200px]");
  });
});
