import { describe, it, expect } from "vitest";
import { planMessageJobBackfill } from "./db/messageJobBackfillPlan.js";
import { encryptLeadField, decryptLeadField } from "./db/leadCrypto.js";

describe("planMessageJobBackfill", () => {
  it("case 1: recipient와 body 평문이면 encrypt 및 복호화 일치 (대소문자/공백 보존)", () => {
    const result1 = planMessageJobBackfill({
      recipient: "01012345678",
      body: "홍길동님 안녕하세요",
    });
    expect(result1.kind).toBe("encrypt");
    if (result1.kind === "encrypt") {
      expect(result1.update.recipient?.startsWith("enc:v1:")).toBe(true);
      expect(result1.update.body?.startsWith("enc:v1:")).toBe(true);
      expect(decryptLeadField(result1.update.recipient)).toBe("01012345678");
      expect(decryptLeadField(result1.update.body)).toBe("홍길동님 안녕하세요");
    }

    const result2 = planMessageJobBackfill({
      recipient: "01012345678",
      body: "  Hello  ",
    });
    expect(result2.kind).toBe("encrypt");
    if (result2.kind === "encrypt") {
      expect(decryptLeadField(result2.update.body)).toBe("  Hello  ");
    }
  });

  it("case 2: 이미 둘 다 암호문이면 skip already_encrypted", () => {
    const encryptedRecipient = encryptLeadField("01012345678");
    const encryptedBody = encryptLeadField("홍길동님 안녕하세요");
    const result = planMessageJobBackfill({
      recipient: encryptedRecipient,
      body: encryptedBody,
    });
    expect(result).toEqual({
      kind: "skip",
      reason: "already_encrypted",
    });
  });

  it("case 3: recipient만 평문, body는 암호문이면 encrypt이고 update에 recipient만 있음 (body 키 없음)", () => {
    const encryptedBody = encryptLeadField("홍길동님 안녕하세요");
    const result = planMessageJobBackfill({
      recipient: "01012345678",
      body: encryptedBody,
    });
    expect(result.kind).toBe("encrypt");
    if (result.kind === "encrypt") {
      expect("recipient" in result.update).toBe(true);
      expect("body" in result.update).toBe(false);
      expect(result.update.recipient?.startsWith("enc:v1:")).toBe(true);
      expect(decryptLeadField(result.update.recipient)).toBe("01012345678");
    }
  });

  it("case 4: isPurged: true이면 skip purged (평문이어도)", () => {
    const result = planMessageJobBackfill({
      isPurged: true,
      recipient: "01012345678",
      body: "홍길동님 안녕하세요",
    });
    expect(result).toEqual({
      kind: "skip",
      reason: "purged",
    });
  });

  it("case 5: 둘 다 PH17b 비식별 값(010-****-****, ***)이면 skip nothing_to_encrypt", () => {
    const result = planMessageJobBackfill({
      recipient: "010-****-****",
      body: "***",
    });
    expect(result).toEqual({
      kind: "skip",
      reason: "nothing_to_encrypt",
    });
  });

  it("case 6: 둘 다 null/undefined/빈 문자열이면 skip nothing_to_encrypt", () => {
    expect(planMessageJobBackfill({ recipient: null, body: undefined })).toEqual({
      kind: "skip",
      reason: "nothing_to_encrypt",
    });
    expect(planMessageJobBackfill({ recipient: "", body: "   " })).toEqual({
      kind: "skip",
      reason: "nothing_to_encrypt",
    });
    expect(planMessageJobBackfill({})).toEqual({
      kind: "skip",
      reason: "nothing_to_encrypt",
    });
  });

  it("case 7: 주입한 dec가 틀린 값을 돌려주면 예외 messageJob backfill verification failed", () => {
    expect(() =>
      planMessageJobBackfill(
        { recipient: "01012345678", body: "홍길동님 안녕하세요" },
        encryptLeadField,
        () => "wrong value",
      ),
    ).toThrow("messageJob backfill verification failed");
  });

  it("case 8: data가 undefined이면 skip nothing_to_encrypt", () => {
    expect(planMessageJobBackfill(undefined)).toEqual({
      kind: "skip",
      reason: "nothing_to_encrypt",
    });
  });
});
