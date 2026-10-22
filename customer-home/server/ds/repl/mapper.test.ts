import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { splitPath, toDocRow } from "./mapper.js";
import { encodeDoc, canonicalJson } from "../../_core/db/codec.js";

describe("ds.repl.mapper (단위)", () => {
  it("루트 문서 경로 분해", () => {
    const res = splitPath("users/u1");
    expect(res).toEqual({
      collection: "users",
      parent_path: "",
      id: "u1",
      path: "users/u1",
      policyKey: "users",
    });
  });

  it("하위 컬렉션 문서 경로 분해", () => {
    const res = splitPath("consultationRequests/c1/activities/a1");
    expect(res).toEqual({
      collection: "activities",
      parent_path: "consultationRequests/c1",
      id: "a1",
      path: "consultationRequests/c1/activities/a1",
      policyKey: "activities(하위)",
    });
  });

  it("특수 ID 그대로 보존 (한글, 공백, 200자, 따옴표)", () => {
    const longId = "a".repeat(200);
    const p1 = splitPath("users/홍길동");
    expect(p1?.id).toBe("홍길동");
    const p2 = splitPath("users/john doe");
    expect(p2?.id).toBe("john doe");
    const p3 = splitPath(`users/${longId}`);
    expect(p3?.id).toBe(longId);
    const p4 = splitPath("users/o'connor");
    expect(p4?.id).toBe("o'connor");
  });

  it("무효 경로 null 반환 (홀수, 빈 세그먼트, 앞뒤 슬래시, 빈 문자열)", () => {
    expect(splitPath("")).toBeNull();
    expect(splitPath("users")).toBeNull();
    expect(splitPath("users/u1/extra")).toBeNull();
    expect(splitPath("/users/u1")).toBeNull();
    expect(splitPath("users/u1/")).toBeNull();
    expect(splitPath("users//u1")).toBeNull();
  });

  it("3단 이상 하위 경로 분해", () => {
    const res = splitPath("a/1/b/2/c/3");
    expect(res).toEqual({
      collection: "c",
      parent_path: "a/1/b/2",
      id: "3",
      path: "a/1/b/2/c/3",
      policyKey: "c(하위)",
    });
  });

  it("toDocRow 데이터 인코딩 및 sha256 해시 생성", () => {
    const rawData = { name: "test", amount: 100 };
    const row = toDocRow({
      path: "users/u1",
      data: rawData,
      version: { n: 1, us: 1000 },
      createUs: 900,
      updateUs: 1000,
    });

    const expectedData = encodeDoc(rawData);
    const expectedHash = createHash("sha256")
      .update(canonicalJson(expectedData))
      .digest("hex");

    expect(row.collection).toBe("users");
    expect(row.parent_path).toBe("");
    expect(row.id).toBe("u1");
    expect(row.path).toBe("users/u1");
    expect(row.data).toEqual(expectedData);
    expect(row.doc_hash).toBe(expectedHash);
    expect(row.create_us).toBe(900);
    expect(row.update_us).toBe(1000);
    expect(row.ds_src_v).toEqual({ n: 1, us: 1000 });
  });
});
