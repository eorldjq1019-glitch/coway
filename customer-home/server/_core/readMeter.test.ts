import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import {
  recordReads,
  getPendingReads,
  maybeFlush,
  getTodayReads,
  _setRedisClientForTests,
  _setLastFlushAtForTests,
  _resetReadMeterForTests,
} from "./readMeter.js";
import {
  isReadCounterEnabled,
  isReadMeterEnabled,
  addReads,
  resetReadCounts,
  readCounterRoutes,
} from "./qaReadCounter.js";
import { ymdKst } from "../../shared/kst.js";

describe("readMeter", () => {
  beforeEach(() => {
    _resetReadMeterForTests();
  });

  afterEach(() => {
    _resetReadMeterForTests();
    vi.restoreAllMocks();
  });

  it("60초 전에는 flush 0, 60초 뒤 1회 INCRBY(n) 및 첫 생성 시 EXPIRE 172800", async () => {
    const incrbyMock = vi.fn().mockResolvedValue(100);
    const expireMock = vi.fn().mockResolvedValue(1);
    const fakeRedis = {
      incrby: incrbyMock,
      expire: expireMock,
    } as any;
    _setRedisClientForTests(fakeRedis);

    const baseTime = 1700000000000;
    _setLastFlushAtForTests(baseTime);
    recordReads(100);
    expect(getPendingReads()).toBe(100);

    // 30초 경과 시점: 60초 미만 & 5000 미만이므로 flush 안 함
    await maybeFlush(baseTime + 30_000);
    expect(incrbyMock).not.toHaveBeenCalled();
    expect(getPendingReads()).toBe(100);

    // 60초 경과 시점: 1회 flush 발생
    await maybeFlush(baseTime + 60_000);
    expect(incrbyMock).toHaveBeenCalledTimes(1);
    const expectedKey = `fsreads:${ymdKst(new Date(baseTime + 60_000))}`;
    expect(incrbyMock).toHaveBeenCalledWith(expectedKey, 100);
    expect(expireMock).toHaveBeenCalledWith(expectedKey, 172800);
    expect(getPendingReads()).toBe(0);
  });

  it("5000 넘으면 60초 전이라도 즉시 flush", async () => {
    const incrbyMock = vi.fn().mockResolvedValue(5500);
    const expireMock = vi.fn().mockResolvedValue(1);
    const fakeRedis = {
      incrby: incrbyMock,
      expire: expireMock,
    } as any;
    _setRedisClientForTests(fakeRedis);

    const baseTime = 1700000000000;
    _setLastFlushAtForTests(baseTime);
    recordReads(5500);

    // 1초만 지났어도 5000 이상이므로 즉시 flush
    await maybeFlush(baseTime + 1000);
    expect(incrbyMock).toHaveBeenCalledTimes(1);
    expect(getPendingReads()).toBe(0);
  });

  it("Redis 실패 시 누적 유지하고 에러를 throw하지 않음", async () => {
    const incrbyMock = vi.fn().mockRejectedValue(new Error("Redis connection refused"));
    const fakeRedis = {
      incrby: incrbyMock,
      expire: vi.fn(),
    } as any;
    _setRedisClientForTests(fakeRedis);

    recordReads(6000);
    await expect(maybeFlush()).resolves.toBeUndefined();
    expect(incrbyMock).toHaveBeenCalled();
    // 실패 시 누적 복원 확인
    expect(getPendingReads()).toBe(6000);
  });

  it("Redis 없음 시 no-op (throw 없음)", async () => {
    _setRedisClientForTests(null);
    recordReads(6000);
    await expect(maybeFlush()).resolves.toBeUndefined();
    await expect(getTodayReads()).resolves.toBe(0);
  });

  it("getTodayReads 메모리 30초 캐시 검증", async () => {
    const getMock = vi.fn().mockResolvedValue(12345);
    const fakeRedis = {
      get: getMock,
    } as any;
    _setRedisClientForTests(fakeRedis);

    const date = new Date("2026-10-20T10:00:00+09:00");
    const reads1 = await getTodayReads(date);
    expect(reads1).toBe(12345);
    expect(getMock).toHaveBeenCalledTimes(1);

    // 30초 이내 재호출 시 Redis 호출 없이 캐시 반환
    const reads2 = await getTodayReads(date);
    expect(reads2).toBe(12345);
    expect(getMock).toHaveBeenCalledTimes(1);
  });
});

describe("qaReadCounter 운영 조건 및 READ_METER=0", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    _resetReadMeterForTests();
    resetReadCounts();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("운영 조건(production, READ_METER!=0, not emulator)에서 에뮬레이터 라우트 미등록 및 계량 연동", () => {
    process.env.NODE_ENV = "production";
    delete process.env.READ_METER;
    delete process.env.FIRESTORE_EMULATOR_HOST;
    delete process.env.QA_READ_COUNTER;

    expect(isReadCounterEnabled()).toBe(false);
    expect(isReadMeterEnabled()).toBe(true);

    const app = express();
    readCounterRoutes(app);
    const routes = (app._router?.stack || []).filter((r: any) =>
      r.route?.path?.startsWith("/api/__qa")
    );
    expect(routes.length).toBe(0);

    // addReads 호출 시 readMeter 에 누적
    addReads("leads", 25);
    expect(getPendingReads()).toBe(25);
  });

  it("READ_METER=0 이면 계량 안 함", () => {
    process.env.NODE_ENV = "production";
    process.env.READ_METER = "0";
    delete process.env.FIRESTORE_EMULATOR_HOST;

    expect(isReadMeterEnabled()).toBe(false);

    addReads("leads", 50);
    expect(getPendingReads()).toBe(0);
  });
});
