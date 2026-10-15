// customer-home/scripts/officialTypeParse.test.mjs
import { test, expect } from "vitest";
import {
  typeGroups,
  typeKeyOfOption,
  buildTypes,
} from "./officialTypeParse.mjs";

test("아이콘 정수기 3 모양: 기능 2값 + 색상 6값 + 부가기능 '사용안함' 1값 -> 기능만 타입 그룹 1개 추출", () => {
  const availAttrcdList = [
    {
      upp_attrcd: { cd: "PE0101", korcdnm: "기능" },
      sub_attrcd: [
        { cd: "PE010101", korcdnm: "냉정수기" },
        { cd: "PE010102", korcdnm: "냉온정수기" },
      ],
    },
    {
      upp_attrcd: { cd: "PE0102", korcdnm: "색상" },
      sub_attrcd: [
        { cd: "PE010201", korcdnm: "화이트" },
        { cd: "PE010202", korcdnm: "베이지" },
        { cd: "PE010203", korcdnm: "그레이" },
        { cd: "PE010204", korcdnm: "블루" },
        { cd: "PE010205", korcdnm: "핑크" },
        { cd: "PE010206", korcdnm: "실버" },
      ],
    },
    {
      upp_attrcd: { cd: "PE0103", korcdnm: "부가기능" },
      sub_attrcd: [
        { cd: "PE010301", korcdnm: "사용안함" },
      ],
    },
  ];

  const groups = typeGroups(availAttrcdList);
  expect(groups).toHaveLength(1);
  expect(groups[0].name).toBe("기능");
  expect(groups[0].values).toHaveLength(2);

  // 12개 옵션 (2 기능 x 6 색상)
  const lpList = [];
  const colors = ["WT", "BG", "GR", "BU", "PK", "SL"];
  for (const c of colors) {
    lpList.push({
      optno: lpList.length + 1,
      modelno: `CP-7220N_${c}`,
      optnattr: `PE010101,PE0102_${c},PE010301`,
      monthamt: "30900",
      finalmonthamt: "26900",
    });
    lpList.push({
      optno: lpList.length + 1,
      modelno: `CHP-7220N_${c}`,
      optnattr: `PE010102,PE0102_${c},PE010301`,
      monthamt: "32900",
      finalmonthamt: "28900",
    });
  }

  const types = buildTypes(lpList, groups);
  expect(types).toHaveLength(2);

  const cold = types.find((t) => t.typeLabel === "냉정수기");
  const hotCold = types.find((t) => t.typeLabel === "냉온정수기");

  expect(cold).toBeDefined();
  expect(cold.modelCodes).toHaveLength(6);
  expect(cold.listFee).toBe(30900);
  expect(cold.contractFee).toBe(26900);

  expect(hotCold).toBeDefined();
  expect(hotCold.modelCodes).toHaveLength(6);
  expect(hotCold.listFee).toBe(32900);
  expect(hotCold.contractFee).toBe(28900);
});

test("색상만 있는 제품 -> 타입 1개 typeLabel null, 전체 모델 포함", () => {
  const availAttrcdList = [
    {
      upp_attrcd: { cd: "PE0102", korcdnm: "색상" },
      sub_attrcd: [
        { cd: "PE010201", korcdnm: "화이트" },
        { cd: "PE010202", korcdnm: "그레이" },
      ],
    },
  ];

  const groups = typeGroups(availAttrcdList);
  expect(groups).toHaveLength(0);

  const lpList = [
    { optno: 1, modelno: "AP-1019D_WT", optnattr: "PE010201", monthamt: "15900", finalmonthamt: "13900" },
    { optno: 2, modelno: "AP-1019D_GR", optnattr: "PE010202", monthamt: "15900", finalmonthamt: "13900" },
  ];

  const types = buildTypes(lpList, groups);
  expect(types).toHaveLength(1);
  expect(types[0].typeLabel).toBeNull();
  expect(types[0].modelCodes).toEqual(["AP-1019D_WT", "AP-1019D_GR"]);
  expect(types[0].optnos).toEqual([1, 2]);
  expect(types[0].listFee).toBe(15900);
  expect(types[0].contractFee).toBe(13900);
});

test("기능·사이즈 2그룹 -> ' · ' 로 이은 키 생성", () => {
  const availAttrcdList = [
    {
      upp_attrcd: { cd: "PE0101", korcdnm: "기능" },
      sub_attrcd: [
        { cd: "PE010101", korcdnm: "살균" },
        { cd: "PE010102", korcdnm: "일반" },
      ],
    },
    {
      upp_attrcd: { cd: "PE0104", korcdnm: "사이즈" },
      sub_attrcd: [
        { cd: "PE010401", korcdnm: "대형" },
        { cd: "PE010402", korcdnm: "중형" },
      ],
    },
  ];

  const groups = typeGroups(availAttrcdList);
  expect(groups).toHaveLength(2);

  const lp = {
    optno: 10,
    modelno: "BAS-100",
    optnattr: "PE010101,PE010402",
    monthamt: "20000",
    finalmonthamt: "18000",
  };

  const key = typeKeyOfOption(lp, groups);
  expect(key).toBe("살균 · 중형");

  const types = buildTypes([lp], groups);
  expect(types).toHaveLength(1);
  expect(types[0].typeLabel).toBe("살균 · 중형");
  expect(types[0].modelCodes).toEqual(["BAS-100"]);
  expect(types[0].optnos).toEqual([10]);
});

test("'사용안함' 만 있는 그룹 제외", () => {
  const availAttrcdList = [
    {
      upp_attrcd: { cd: "PE9999", korcdnm: "기타옵션" },
      sub_attrcd: [
        { cd: "PE999901", korcdnm: "사용안함" },
        { cd: "PE999902", korcdnm: "사용안함 " },
      ],
    },
  ];

  const groups = typeGroups(availAttrcdList);
  expect(groups).toHaveLength(0);
});
