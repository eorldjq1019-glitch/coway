import { test } from "vitest";
import assert from "node:assert/strict";
import {
  normColor,
  colorFromAttr,
  colorFromOption,
  safeKeyPart,
  buildKeys,
  findMissingColors,
  findManifestProductByPDir,
} from "./officialColorPhotos.mjs";

test("colorFromOption: 색상 그룹 파싱 및 null 처리", () => {
  // 1. 매트리스형 (사이즈·경도만 있고 색상 그룹 없음) -> null
  const mattressAttrcdList = [
    {
      upp_attrcd: { cd: "PE0501", korcdnm: "사이즈" },
      sub_attrcd: [{ cd: "PE050101", korcdnm: "슈퍼싱글(SS)" }],
    },
    {
      upp_attrcd: { cd: "PE0502", korcdnm: "경도" },
      sub_attrcd: [{ cd: "PE050201", korcdnm: "단단함(Hard)" }],
    },
  ];
  const mattressLp = { optnattr: "PE050101,PE050201" };
  assert.equal(colorFromOption(mattressLp, mattressAttrcdList), null);

  // 2. 공기청정기형 (타입 그룹 + 색상 그룹 "샌드 베이지") -> "샌드 베이지"
  const airAttrcdList = [
    {
      upp_attrcd: { cd: "PE0101", korcdnm: "타입" },
      sub_attrcd: [{ cd: "PE010101", korcdnm: "IoCare형" }],
    },
    {
      upp_attrcd: { cd: "PE0102", korcdnm: "색상" },
      sub_attrcd: [
        { cd: "PE010201", korcdnm: "샌드 베이지" },
        { cd: "PE010202", korcdnm: "포슬린 화이트" },
      ],
    },
  ];
  const airLp = { optnattr: "PE010101,PE010201" };
  assert.equal(colorFromOption(airLp, airAttrcdList), "샌드 베이지");

  // 3. 코드가 색상 그룹에 없음 -> null
  const unknownLp = { optnattr: "PE010101,PE999999" };
  assert.equal(colorFromOption(unknownLp, airAttrcdList), null);
});

test("colorFromAttr: 쉼표 분리 후 마지막 색상 추출", () => {
  assert.equal(colorFromAttr("IoCare형,샌드 베이지"), "샌드 베이지");
  assert.equal(colorFromAttr("화이트"), "화이트");
  assert.equal(colorFromAttr("사용안함,퓨어 화이트"), "퓨어 화이트");
  assert.equal(colorFromAttr(""), null);
  assert.equal(colorFromAttr(null), null);
});

test("normColor: 공백 제거 및 소문자화", () => {
  assert.equal(normColor("샌드 베이지"), "샌드베이지");
  assert.equal(normColor("샌드베이지"), "샌드베이지");
  assert.equal(normColor("  Pure White  "), "purewhite");
  assert.equal(normColor("샌드 베이지"), normColor("샌드베이지"));
});

test("safeKeyPart: 허용 문자 외 제거 및 하이픈 정규화", () => {
  assert.equal(safeKeyPart("노블 공기청정기(100㎡)"), "노블-공기청정기100");
  assert.equal(safeKeyPart("아이콘 정수기 2 / 화이트"), "아이콘-정수기-2-화이트");
  assert.equal(safeKeyPart("샌드 베이지"), "샌드-베이지");
  assert.equal(safeKeyPart("---테스트---"), "테스트");
});

test("buildKeys: R2 full 및 thumb 경로 생성", () => {
  const keys = buildKeys("air", "p-010e6a07", "노블 공기청정기(100㎡)", "샌드 베이지");
  assert.deepEqual(keys, {
    full: "products/air/p-010e6a07/노블-공기청정기100_샌드-베이지.full.webp",
    thumb: "products/air/p-010e6a07/노블-공기청정기100_샌드-베이지.thumb.webp",
  });
});

test("findMissingColors: 이미 있는 색상 제외, 중복 제거, optexporefl N 제외, 색상 없는 옵션 제외", () => {
  const manifestProduct = {
    name: "테스트 제품",
    images: [
      { colorName: "샌드 베이지", full: "products/air/p-1/1.full.webp" },
      { colorName: "화이트", full: "products/air/p-1/2.full.webp" },
    ],
  };

  const availAttrcdList = [
    {
      upp_attrcd: { cd: "PE01", korcdnm: "색상" },
      sub_attrcd: [
        { cd: "PE0101", korcdnm: "샌드베이지" },
        { cd: "PE0102", korcdnm: "페블 그레이" },
        { cd: "PE0103", korcdnm: "페블그레이" },
        { cd: "PE0104", korcdnm: "블랙" },
      ],
    },
    {
      upp_attrcd: { cd: "PE02", korcdnm: "사이즈" },
      sub_attrcd: [{ cd: "PE0201", korcdnm: "슈퍼싱글(SS)" }],
    },
  ];

  const officialOptions = [
    {
      optno: 1,
      modelno: "M-01",
      optnattr: "PE0101", // 샌드베이지 -> normColor 같음 -> 제외
      saveimgloc: "https://example.com/1.png",
      optexporefl: "Y",
    },
    {
      optno: 2,
      modelno: "M-02",
      optnattr: "PE0102", // 페블 그레이 -> 신규
      saveimgloc: "https://example.com/2.png",
      optexporefl: "Y",
    },
    {
      optno: 3,
      modelno: "M-03",
      optnattr: "PE0103", // 페블그레이 -> 위와 중복 -> 제외
      saveimgloc: "https://example.com/3.png",
      optexporefl: "Y",
    },
    {
      optno: 4,
      modelno: "M-04",
      optnattr: "PE0104", // 블랙
      saveimgloc: "https://example.com/4.png",
      optexporefl: "N", // 노출 플래그 N -> 제외
    },
    {
      optno: 5,
      modelno: "M-05",
      optnattr: "PE0201", // 사이즈만 있음 (색상 그룹 없음) -> 0건
      saveimgloc: "https://example.com/5.png",
      optexporefl: "Y",
    },
  ];

  const missing = findMissingColors(manifestProduct, officialOptions, availAttrcdList);
  assert.equal(missing.length, 1);
  assert.deepEqual(missing[0], {
    colorName: "페블 그레이",
    modelCode: "M-02",
    sourceUrl: "https://example.com/2.png",
    optno: 2,
  });
});

test("findManifestProductByPDir: pDir로 매니페스트 제품 찾기", () => {
  const manifest = {
    categories: {
      air: {
        products: [
          {
            name: "제품A",
            images: [{ full: "products/air/p-1111/img.full.webp" }],
          },
          {
            name: "제품B",
            images: [{ full: "products/air/p-2222/img.full.webp" }],
          },
        ],
      },
      water: {
        products: [
          {
            name: "정수기A",
            images: [{ full: "products/water/p-3333/img.full.webp" }],
          },
        ],
      },
    },
  };

  const found = findManifestProductByPDir(manifest, "p-2222");
  assert.ok(found);
  assert.equal(found.catSlug, "air");
  assert.equal(found.product.name, "제품B");
  assert.equal(found.index, 1);

  const notFound = findManifestProductByPDir(manifest, "p-9999");
  assert.equal(notFound, null);
});
