/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { parseCsv, escapeHtml, generatePrintHtml, printCsvAsPdf } from "./printCsvAsPdf";

describe("printCsvAsPdf — parseCsv", () => {
  it("BOM(\\uFEFF)을 정상 제거하고 파싱한다", () => {
    const csv = "\uFEFF이름,나이\n홍길동,30";
    const rows = parseCsv(csv);
    expect(rows).toEqual([
      ["이름", "나이"],
      ["홍길동", "30"],
    ]);
  });

  it("큰따옴표 안의 쉼표(,)를 필드 구분자로 오인하지 않는다", () => {
    const csv = '번호,"서울, 강남구",비고\n1,"부산, 해운대구",완료';
    const rows = parseCsv(csv);
    expect(rows).toEqual([
      ["번호", "서울, 강남구", "비고"],
      ["1", "부산, 해운대구", "완료"],
    ]);
  });

  it("큰따옴표 안의 줄바꿈(\\n, \\r\\n)을 행 구분자로 오인하지 않는다", () => {
    const csv = '아이디,메모\n101,"첫 번째 줄\n두 번째 줄"\n102,"단일 줄"';
    const rows = parseCsv(csv);
    expect(rows).toEqual([
      ["아이디", "메모"],
      ["101", "첫 번째 줄\n두 번째 줄"],
      ["102", "단일 줄"],
    ]);
  });

  it('큰따옴표 안의 이스케이프된 큰따옴표("")를 단일 큰따옴표(")로 복원한다', () => {
    const csv = '항목,내용\n인용,"그는 ""안녕""이라고 말했다"';
    const rows = parseCsv(csv);
    expect(rows).toEqual([
      ["항목", "내용"],
      ["인용", '그는 "안녕"이라고 말했다'],
    ]);
  });
});

describe("printCsvAsPdf — HTML 생성 및 인쇄", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("셀에 <script> 태그가 있어도 실행되지 않게 HTML 이스케이프된다", () => {
    const csv = '이름,비고\n"<script>alert(1)</script>",위험문구';
    const html = generatePrintHtml({
      title: "보안 테스트",
      csvText: csv,
    });

    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toMatch(/<script>alert\(1\)<\/script>/);

    // DOM에 주입 시 script 엘리먼트가 생성되지 않아야 함
    const container = document.createElement("div");
    container.innerHTML = html;
    expect(container.getElementsByTagName("script").length).toBe(0);
  });

  it("소계 및 합계로 시작하는 줄은 굵게(total-row 및 font-weight: bold) 스타일이 적용된다", () => {
    const csv = "구분,금액\n기본급,2000000\n수당,300000\n소계,2300000\n합계,2300000";
    const html = generatePrintHtml({
      title: "정산표",
      csvText: csv,
    });

    expect(html).toContain('class="total-row"');
    expect(html).toContain("font-weight: bold; background-color: #f3f4f6;");
  });

  it("printCsvAsPdf 실행 시 숨겨진 iframe을 만들고 print()를 호출한다", () => {
    let printed = false;
    let writtenHtml = "";

    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const el = originalCreateElement(tagName);
      if (tagName.toLowerCase() === "iframe") {
        const iframe = el as HTMLIFrameElement;
        const fakeDoc = {
          open: vi.fn(),
          write: vi.fn((content: string) => {
            writtenHtml = content;
          }),
          close: vi.fn(),
        };
        Object.defineProperty(iframe, "contentDocument", {
          get: () => fakeDoc,
          configurable: true,
        });
        Object.defineProperty(iframe, "contentWindow", {
          get: () => ({
            document: fakeDoc,
            focus: vi.fn(),
            print: vi.fn(() => {
              printed = true;
            }),
          }),
          configurable: true,
        });
      }
      return el;
    });

    printCsvAsPdf({
      title: "출력 테스트",
      csvText: "헤더1,헤더2\n값1,값2",
      subtitle: "2026-10-21 KST",
    });

    expect(printed).toBe(true);
    expect(writtenHtml).toContain("출력 테스트");
    expect(writtenHtml).toContain("2026-10-21 KST");
    expect(writtenHtml).toContain("헤더1");
  });
});
