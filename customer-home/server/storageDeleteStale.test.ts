import { describe, it, expect, vi, beforeEach } from "vitest";

const mockSend = vi.fn();

vi.mock("@aws-sdk/client-s3", () => {
  class MockS3Client {
    send = mockSend;
  }
  class MockListObjectsV2Command {
    constructor(public input: any) {}
  }
  class MockDeleteObjectCommand {
    constructor(public input: any) {}
  }
  return {
    S3Client: MockS3Client,
    ListObjectsV2Command: MockListObjectsV2Command,
    DeleteObjectCommand: MockDeleteObjectCommand,
    PutObjectCommand: class {
      constructor(public input: any) {}
    },
    GetObjectCommand: class {
      constructor(public input: any) {}
    },
  };
});

process.env.R2_ACCOUNT_ID = "mock-account";
process.env.R2_ACCESS_KEY_ID = "mock-key";
process.env.R2_SECRET_ACCESS_KEY = "mock-secret";
process.env.R2_BUCKET_NAME = "test-bucket";

import { storageDeleteStale } from "./storage.js";

describe("storageDeleteStale pagination across ListObjectsV2", () => {
  beforeEach(() => {
    mockSend.mockReset();
  });

  it("2페이지 목에서 두 페이지의 만료 객체를 모두 삭제", async () => {
    const now = Date.now();
    const oldTime = new Date(now - 100_000);
    const freshTime = new Date(now - 1_000);

    mockSend.mockImplementation(async (command: any) => {
      if (command.input?.Prefix !== undefined) {
        if (!command.input.ContinuationToken) {
          // Page 1
          return {
            Contents: [
              { Key: "hq-reports/page1_old.xlsx", LastModified: oldTime },
              { Key: "hq-reports/page1_fresh.xlsx", LastModified: freshTime },
            ],
            NextContinuationToken: "page2-token",
          };
        } else if (command.input.ContinuationToken === "page2-token") {
          // Page 2
          return {
            Contents: [
              { Key: "hq-reports/page2_old.xlsx", LastModified: oldTime },
            ],
            NextContinuationToken: undefined,
          };
        }
      }
      return {};
    });

    const deletedCount = await storageDeleteStale("hq-reports/", 50_000);

    expect(deletedCount).toBe(2);

    const listCalls = mockSend.mock.calls.filter(
      (c) => c[0].input?.Prefix !== undefined
    );
    expect(listCalls).toHaveLength(2);
    expect(listCalls[0][0].input.ContinuationToken).toBeUndefined();
    expect(listCalls[1][0].input.ContinuationToken).toBe("page2-token");

    const deleteCalls = mockSend.mock.calls.filter(
      (c) => c[0].input?.Key !== undefined && c[0].input?.Prefix === undefined
    );
    expect(deleteCalls).toHaveLength(2);
    expect(deleteCalls[0][0].input.Key).toBe("hq-reports/page1_old.xlsx");
    expect(deleteCalls[1][0].input.Key).toBe("hq-reports/page2_old.xlsx");
  });
});
