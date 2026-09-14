import { describe, it, expect } from "vitest";
import { maskErrorPii } from "./db/clientErrors.js";

describe("clientErrors - maskErrorPii 정밀 마스킹 및 HEAD 회귀 검증", () => {
  it("1. 16진수 오프셋 (0xdeadbeef 원문 유지 및 0x1073741824 HEAD 동일 과마스킹)", () => {
    const raw = "Crash at memory address 0xdeadbeef offset";
    expect(maskErrorPii(raw)).toBe(raw);
    expect(maskErrorPii("0xdeadbeef")).toBe("0xdeadbeef");
    expect(maskErrorPii("Crash at memory address 0x1073741824 offset")).toBe(
      "Crash at memory address 0x010-****-1824 offset"
    );
    expect(maskErrorPii("0x1073741824")).toBe("0x010-****-1824");
  });

  it("2. 점(.) 구분자 모바일 번호 마스킹 (010.1234.5678)", () => {
    expect(maskErrorPii("문의 010.1234.5678 수신")).toBe("문의 010-****-5678 수신");
  });

  it("3. 괄호() 구분자 유선 번호 마스킹 (02)1234-5678)", () => {
    expect(maskErrorPii("지사 번호 02)1234-5678 안내")).toBe("지사 번호 02-****-5678 안내");
  });

  it("4. +82 국가코드 유선 번호 마스킹 (+82-2-1234-5678)", () => {
    expect(maskErrorPii("본사 대표 +82-2-1234-5678")).toBe("본사 대표 +82-2-****-5678");
  });

  it("5. 하이픈 포함 주민등록번호 마스킹 (900101-1234567)", () => {
    expect(maskErrorPii("주민번호: 900101-1234567 확인")).toBe("주민번호: 900101-******* 확인");
  });

  it("6. 이메일 마스킹 (maskEmail 연동)", () => {
    expect(maskErrorPii("연락처 admin@coway.co.kr 및 user@test.com")).toBe(
      "연락처 ad***@coway.co.kr 및 us**@test.com"
    );
  });

  it("7. null, undefined, 빈 문자열 안전 처리", () => {
    expect(maskErrorPii(null)).toBe("");
    expect(maskErrorPii(undefined)).toBe("");
    expect(maskErrorPii("")).toBe("");
  });

  it("8. 주민등록번호 구분자([-. ]) 마스킹", () => {
    expect(maskErrorPii("900101 1234567")).toBe("900101-*******");
    expect(maskErrorPii("900101.1234567")).toBe("900101-*******");
    expect(maskErrorPii("900101-1234567")).toBe("900101-*******");
  });

  it("9. RRN 다양한 구분자 및 무구분자 13자리 마스킹 4건", () => {
    expect(maskErrorPii("9001011234567")).toBe("900101-*******");
    expect(maskErrorPii("id=9001011234567")).toBe("id=900101-*******");
    expect(maskErrorPii("900101\t1234567")).toBe("900101-*******");
    expect(maskErrorPii("900101–1234567")).toBe("900101-*******");
  });

  it("10. HEAD 회귀 전수 검증 - RRN 성별코드 [0-9] 전체 및 전화 경계 마스킹", () => {
    expect(maskErrorPii("900101-9234567")).toBe("900101-*******");
    expect(maskErrorPii("001231-0123456")).toBe("001231-*******");
    expect(maskErrorPii("uid01012345678")).toBe("uid010-****-5678");
    expect(maskErrorPii("010-1234-56789")).toBe("010-****-56789");
    expect(maskErrorPii("+821012345678")).toBe("+8210-****-5678");
    expect(maskErrorPii("01012345678")).toBe("010-****-5678");
  });

  it("11. 과마스킹 허용 케이스 (HEAD 동일 동작 검증: epoch 타임스탬프, 12자리 계좌)", () => {
    expect(maskErrorPii("1757840000000")).toBe("175784-*******");
    expect(maskErrorPii("build 1757840000000 ms completed successfully")).toBe(
      "build 175784-******* ms completed successfully"
    );
    expect(maskErrorPii("110123456789")).toBe("011-****-456789");
  });

  it("12. SMALL_6 회귀 방지: 앞자리 숫자/점 결합 전화번호 및 구분자 마스킹", () => {
    expect(maskErrorPii("at line 18.010-1234-5678 col 3")).toBe(
      "at line 18.010-****-5678 col 3"
    );
    expect(maskErrorPii("chunk 19.01012345678 failed")).toBe(
      "chunk 19.010-****-5678 failed"
    );
    expect(maskErrorPii("010.1234.5678")).toBe("010-****-5678");
    expect(maskErrorPii("02)1234-5678")).toBe("02-****-5678");
  });
});

