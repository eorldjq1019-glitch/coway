import { test } from "vitest";
import assert from "node:assert/strict";
import { buildOfficialReviewDocs } from "./officialReviewDocs.mjs";

test("buildOfficialReviewDocs - 길이 미달 제외 및 perProduct 제한", () => {
  const official = {
    products: {
      "prod-1": {
        url: "https://www.coway.com/detail?prdno=1",
        reviews: [
          { rvno: 101, rating: 5, body: "너무 좋아요 정말 최고입니다 추천해요!", authorMasked: "김*" },
          { rvno: 102, rating: 4, body: "짧은글", authorMasked: "이*" }, // 10자 미만 제외
          { rvno: 103, rating: 4, body: "디자인 깔끔하고 소음도 거의 없어요", authorMasked: "박*" },
          { rvno: 104, rating: 5, body: "물 맛도 좋고 필터 교체도 편리합니다", authorMasked: "최*" },
        ],
      },
    },
  };
  const products = {
    "prod-1": { category: "정수기" },
  };

  const { docs, skipped } = buildOfficialReviewDocs(official, products, { perProduct: 2 });
  assert.equal(docs.length, 2);
  assert.equal(docs[0].id, "official-101");
  assert.equal(docs[1].id, "official-103");
  assert.equal(skipped.shortBody, 1);
});

test("buildOfficialReviewDocs - rating 범위 클램핑 (1~5 정수)", () => {
  const official = {
    products: {
      "prod-1": {
        reviews: [
          { rvno: 201, rating: 0, body: "최소 평점 테스트입니다 열글자 이상" },
          { rvno: 202, rating: 9, body: "최대 평점 테스트입니다 열글자 이상" },
          { rvno: 203, rating: 4.8, body: "소수점 평점 테스트입니다 열글자 이상" },
        ],
      },
    },
  };
  const products = { "prod-1": { category: "정수기" } };

  const { docs } = buildOfficialReviewDocs(official, products, { perProduct: 10 });
  assert.equal(docs[0].data.rating, 1);
  assert.equal(docs[1].data.rating, 5);
  assert.equal(docs[2].data.rating, 4);
});

test("buildOfficialReviewDocs - 필드 자르기 및 기본값", () => {
  const longTitle = "A".repeat(120);
  const longBody = "B".repeat(1500);
  const longAuthor = "C".repeat(50);
  const longOption = "D".repeat(100);

  const official = {
    products: {
      "prod-1": {
        url: "https://www.coway.com/detail?prdno=1",
        reviews: [
          {
            rvno: 301,
            title: longTitle,
            body: longBody,
            authorMasked: longAuthor,
            option: longOption,
            createdAt: "2026-05-01T00:00:00.000Z",
          },
          {
            rvno: 302,
            title: null,
            body: "작성자 없는 경우 기본값 테스트 본문입니다",
            authorMasked: null,
            option: null,
          },
        ],
      },
    },
  };
  const products = { "prod-1": { category: "정수기" } };

  const { docs } = buildOfficialReviewDocs(official, products, { perProduct: 10 });
  assert.equal(docs[0].data.title?.length, 80);
  assert.equal(docs[0].data.body.length, 1000);
  assert.equal(docs[0].data.authorMasked.length, 20);
  assert.equal(docs[0].data.option?.length, 80);
  assert.equal(docs[0].data.source, "coway.com");
  assert.equal(docs[0].data.sourceUrl, "https://www.coway.com/detail?prdno=1");

  assert.equal(docs[1].data.authorMasked, "구매고객");
  assert.equal(docs[1].data.title, null);
  assert.equal(docs[1].data.option, null);
});

test("buildOfficialReviewDocs - skipped: 없는 id, category 없는 제품", () => {
  const official = {
    products: {
      "prod-unknown": {
        reviews: [{ rvno: 401, body: "등록되지 않은 제품 리뷰 열글자 이상" }],
      },
      "prod-no-cat": {
        reviews: [{ rvno: 402, body: "카테고리가 누락된 제품 리뷰 열글자 이상" }],
      },
    },
  };
  const products = {
    "prod-no-cat": { category: "" },
  };

  const { docs, skipped } = buildOfficialReviewDocs(official, products);
  assert.equal(docs.length, 0);
  assert.equal(skipped.noProduct, 1);
  assert.equal(skipped.noCategory, 1);
});

test("buildOfficialReviewDocs - 중복 rvno 한 번만 처리", () => {
  const official = {
    products: {
      "prod-1": {
        reviews: [
          { rvno: 501, body: "첫 번째 등록된 리뷰 열글자 이상입니다" },
          { rvno: 501, body: "중복된 리뷰 번호 열글자 이상입니다" },
        ],
      },
    },
  };
  const products = { "prod-1": { category: "정수기" } };

  const { docs, skipped } = buildOfficialReviewDocs(official, products);
  assert.equal(docs.length, 1);
  assert.equal(skipped.duplicateRvno, 1);
});
