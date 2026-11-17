import { describe, it, expect, vi, beforeEach } from "vitest";

const mockSend = vi.fn();
vi.mock("@aws-sdk/client-s3", () => {
  return {
    S3Client: vi.fn().mockImplementation(function (this: any) {
      this.send = mockSend;
      return this;
    }),
    PutObjectCommand: vi.fn().mockImplementation(function (this: any, args: any) {
      Object.assign(this, { _type: "PutObjectCommand", ...args });
      return this;
    }),
    DeleteObjectCommand: vi.fn().mockImplementation(function (this: any, args: any) {
      Object.assign(this, { _type: "DeleteObjectCommand", ...args });
      return this;
    }),
    GetObjectCommand: vi.fn().mockImplementation(function (this: any, args: any) {
      Object.assign(this, { _type: "GetObjectCommand", ...args });
      return this;
    }),
  };
});

const mockGetSignedUrl = vi.fn();
vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: (...args: any[]) => mockGetSignedUrl(...args),
}));

import { privatePut, privateSignedUrl, privateDelete, privateGetObject } from "./storagePrivate.js";

describe("customer-home/server/storagePrivate", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...origEnv };
    delete process.env.R2_PRIVATE_BUCKET_NAME;
    delete process.env.R2_PRIVATE_ACCESS_KEY_ID;
    delete process.env.R2_PRIVATE_SECRET_ACCESS_KEY;
    delete process.env.R2_ACCOUNT_ID;
  });

  it("1. 설정이 하나라도 비면 PRIVATE_STORAGE_NOT_CONFIGURED 예외가 발생하고 S3 send를 호출하지 않는다", async () => {
    process.env.R2_ACCOUNT_ID = "test-account";
    process.env.R2_PRIVATE_BUCKET_NAME = "coway-private-test";
    // ACCESS_KEY_ID missing
    await expect(privatePut("partner-docs/p1/doc.pdf", Buffer.from("data"), "application/pdf"))
      .rejects.toThrow("PRIVATE_STORAGE_NOT_CONFIGURED");
    await expect(privateSignedUrl("partner-docs/p1/doc.pdf", 300))
      .rejects.toThrow("PRIVATE_STORAGE_NOT_CONFIGURED");
    await expect(privateDelete("partner-docs/p1/doc.pdf"))
      .rejects.toThrow("PRIVATE_STORAGE_NOT_CONFIGURED");
    expect(mockSend).not.toHaveBeenCalled();
    expect(mockGetSignedUrl).not.toHaveBeenCalled();
  });

  it("2. 키가 partner-docs/ 로 시작하지 않으면 거부된다", async () => {
    process.env.R2_ACCOUNT_ID = "test-account";
    process.env.R2_PRIVATE_BUCKET_NAME = "coway-private-test";
    process.env.R2_PRIVATE_ACCESS_KEY_ID = "test-key-id";
    process.env.R2_PRIVATE_SECRET_ACCESS_KEY = "test-secret-key";

    await expect(privatePut("other-folder/doc.pdf", Buffer.from("data"), "application/pdf"))
      .rejects.toThrow("INVALID_STORAGE_KEY_PREFIX");
    await expect(privateSignedUrl("other-folder/doc.pdf", 300))
      .rejects.toThrow("INVALID_STORAGE_KEY_PREFIX");
    await expect(privateDelete("other-folder/doc.pdf"))
      .rejects.toThrow("INVALID_STORAGE_KEY_PREFIX");
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("3. 정상 호출 시 Bucket이 비공개 버킷 이름인지 단언한다", async () => {
    process.env.R2_ACCOUNT_ID = "test-account";
    const privateBucketName = "coway-private-bucket-unique";
    process.env.R2_PRIVATE_BUCKET_NAME = privateBucketName;
    process.env.R2_PRIVATE_ACCESS_KEY_ID = "test-key-id";
    process.env.R2_PRIVATE_SECRET_ACCESS_KEY = "test-secret-key";

    mockSend.mockResolvedValueOnce({});
    const putRes = await privatePut("partner-docs/p1/id_card.png", Buffer.from("fake-img"), "image/png");
    expect(putRes.key).toMatch(/^partner-docs\/p1\/id_card_[a-f0-9]{8}\.png$/);
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        _type: "PutObjectCommand",
        Bucket: privateBucketName,
        Key: putRes.key,
        ContentType: "image/png",
      })
    );

    mockGetSignedUrl.mockResolvedValueOnce("https://private.signed.url/test");
    const signedUrl = await privateSignedUrl("partner-docs/p1/id_card.png", 300);
    expect(signedUrl).toBe("https://private.signed.url/test");
    expect(mockGetSignedUrl).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        _type: "GetObjectCommand",
        Bucket: privateBucketName,
        Key: "partner-docs/p1/id_card.png",
      }),
      { expiresIn: 300 }
    );

    mockSend.mockResolvedValueOnce({});
    const delRes = await privateDelete("partner-docs/p1/id_card.png");
    expect(delRes).toBe(true);
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        _type: "DeleteObjectCommand",
        Bucket: privateBucketName,
        Key: "partner-docs/p1/id_card.png",
      })
    );
  });

  it("4. auditLogs/ 키는 privatePut 이 받아들이고 비공개 버킷에 쓴다", async () => {
    process.env.R2_ACCOUNT_ID = "test-account";
    process.env.R2_PRIVATE_BUCKET_NAME = "coway-private-test";
    process.env.R2_PRIVATE_ACCESS_KEY_ID = "test-key-id";
    process.env.R2_PRIVATE_SECRET_ACCESS_KEY = "test-secret-key";

    mockSend.mockResolvedValueOnce({});
    const res = await privatePut("auditLogs/2026-11/a-b.ndjson", Buffer.from("x"), "application/x-ndjson", { exactKey: true });
    expect(res.key).toBe("auditLogs/2026-11/a-b.ndjson");
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        _type: "PutObjectCommand",
        Bucket: "coway-private-test",
        Key: "auditLogs/2026-11/a-b.ndjson",
      })
    );
  });

  it("5. privateGetObject 는 Body 를 stream 으로 돌려준다", async () => {
    process.env.R2_ACCOUNT_ID = "test-account";
    process.env.R2_PRIVATE_BUCKET_NAME = "coway-private-test";
    process.env.R2_PRIVATE_ACCESS_KEY_ID = "test-key-id";
    process.env.R2_PRIVATE_SECRET_ACCESS_KEY = "test-secret-key";

    mockSend.mockResolvedValueOnce({ Body: "B", ContentType: "t", ContentLength: 1 });
    const res = await privateGetObject("auditLogs/2026-11/a-b.ndjson");
    expect(res).toEqual({ stream: "B", contentType: "t", contentLength: 1 });
  });

  it("6. privateGetObject 는 NoSuchKey 면 null, 그 밖의 오류는 던진다", async () => {
    process.env.R2_ACCOUNT_ID = "test-account";
    process.env.R2_PRIVATE_BUCKET_NAME = "coway-private-test";
    process.env.R2_PRIVATE_ACCESS_KEY_ID = "test-key-id";
    process.env.R2_PRIVATE_SECRET_ACCESS_KEY = "test-secret-key";

    mockSend.mockRejectedValueOnce(Object.assign(new Error("x"), { name: "NoSuchKey" }));
    const resNull = await privateGetObject("auditLogs/2026-11/a-b.ndjson");
    expect(resNull).toBeNull();

    mockSend.mockRejectedValueOnce(new Error("boom"));
    await expect(privateGetObject("auditLogs/2026-11/a-b.ndjson")).rejects.toThrow("boom");
  });

  it("7. privateGetObject 도 허용 밖 접두사를 거부한다", async () => {
    process.env.R2_ACCOUNT_ID = "test-account";
    process.env.R2_PRIVATE_BUCKET_NAME = "coway-private-test";
    process.env.R2_PRIVATE_ACCESS_KEY_ID = "test-key-id";
    process.env.R2_PRIVATE_SECRET_ACCESS_KEY = "test-secret-key";

    await expect(privateGetObject("other-folder/x")).rejects.toThrow("INVALID_STORAGE_KEY_PREFIX");
    expect(mockSend).toHaveBeenCalledTimes(0);
  });
});
