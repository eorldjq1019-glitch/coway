import { describe, it, expect } from "vitest";
import { encryptLeadField } from "./db/leadCrypto.js";
import { presentMessageJob } from "./db/messageJobPresenter.js";

describe("presentMessageJob", () => {
  it("① 암호화된 recipient는 마스킹되고 암호화된 body는 복호화된다", () => {
    const input = {
      recipient: encryptLeadField("01012345678"),
      body: encryptLeadField("홍길동님 안녕하세요"),
    };
    const result = presentMessageJob(input);
    expect(result.recipient).toBe("010-****-5678");
    expect(result.body).toBe("홍길동님 안녕하세요");
  });

  it("② 기존 평문 문서는 같은 마스킹이 적용되고 본문은 그대로 유지된다", () => {
    const input = {
      recipient: "01012345678",
      body: "평문 본문",
    };
    const result = presentMessageJob(input);
    expect(result.recipient).toBe("010-****-5678");
    expect(result.body).toBe("평문 본문");
  });

  it("③ recipient와 body가 null이면 그대로 null이다", () => {
    const input = {
      recipient: null,
      body: null,
    };
    const result = presentMessageJob(input);
    expect(result.recipient).toBeNull();
    expect(result.body).toBeNull();
  });

  it("④ id, status 등 다른 필드는 그대로 보존된다", () => {
    const input = {
      id: "job-123",
      status: "scheduled",
      attemptCount: 0,
      recipient: encryptLeadField("01099998888"),
      body: encryptLeadField("안녕하세요"),
    };
    const result = presentMessageJob(input);
    expect(result.id).toBe("job-123");
    expect(result.status).toBe("scheduled");
    expect(result.attemptCount).toBe(0);
    expect(result.recipient).toBe("010-****-8888");
    expect(result.body).toBe("안녕하세요");
  });
});
