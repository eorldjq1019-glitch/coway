import { describe, it, expect } from "vitest";
import { parseCsvTable, detectDelimiter } from "./csvTable";

describe("csvTable", () => {
  it("parses comma CSV with BOM, quotes, escaped quotes and newlines inside quotes", () => {
    const text = '﻿이름,연락처,상담내용\r\n홍길동,010-1234-5678,"정수기, 비데 ""문의""\n저녁 연락"\r\n\r\n김테스트,01098765432,\n';
    expect(parseCsvTable(text)).toEqual([
      ["이름", "연락처", "상담내용"],
      ["홍길동", "010-1234-5678", '정수기, 비데 "문의"\n저녁 연락'],
      ["김테스트", "01098765432", ""],
    ]);
  });

  it("detects tab-separated text pasted from Google Sheets", () => {
    const text = "이름\t연락처\n홍길동\t010-1111-2222";
    expect(detectDelimiter(text)).toBe("\t");
    expect(parseCsvTable(text)).toEqual([["이름", "연락처"], ["홍길동", "010-1111-2222"]]);
  });

  it("drops fully empty rows and handles a missing trailing newline", () => {
    expect(parseCsvTable("a,b\n,\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});
