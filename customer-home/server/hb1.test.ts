import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  parseHomeBenefits,
  DEFAULT_HOME_BENEFITS,
  HOME_BENEFITS_KEY,
  SITE_VERIFICATION_KEY,
} from "../shared/homeBenefits.js";
import { systemConfigsRouter } from "./routers/systemConfigs.js";
import * as dbMod from "./db.js";

describe("HB1 — 홈 혜택 및 검색엔진 소유 확인 검증", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("parseHomeBenefits: 정상 데이터 파싱", () => {
    const valid = {
      items: [
        { title: "혜택 1", desc: "설명 1", enabled: true },
        { title: "혜택 2", desc: "설명 2", enabled: false },
        { title: "혜택 3", desc: "설명 3", enabled: true },
      ],
    };
    const parsed = parseHomeBenefits(valid);
    expect(parsed).toEqual(valid.items);
  });

  it("parseHomeBenefits: 길이 3 아님 → null", () => {
    expect(parseHomeBenefits({ items: [{ title: "1", desc: "1", enabled: true }] })).toBeNull();
    expect(
      parseHomeBenefits({
        items: [
          { title: "1", desc: "1", enabled: true },
          { title: "2", desc: "2", enabled: true },
          { title: "3", desc: "3", enabled: true },
          { title: "4", desc: "4", enabled: true },
        ],
      })
    ).toBeNull();
  });

  it("parseHomeBenefits: 글자 수 초과 → null", () => {
    // title > 20자
    expect(
      parseHomeBenefits({
        items: [
          { title: "가".repeat(21), desc: "설명", enabled: true },
          { title: "정상", desc: "설명", enabled: true },
          { title: "정상", desc: "설명", enabled: true },
        ],
      })
    ).toBeNull();

    // desc > 60자
    expect(
      parseHomeBenefits({
        items: [
          { title: "정상", desc: "가".repeat(61), enabled: true },
          { title: "정상", desc: "설명", enabled: true },
          { title: "정상", desc: "설명", enabled: true },
        ],
      })
    ).toBeNull();
  });

  it("save: home_benefits 형식 오류에 BAD_REQUEST 및 firestore set 호출 0건", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    const caller = systemConfigsRouter.createCaller({
      user: { role: "president", openId: "pres-1", email: "pres@coway.kr" } as any,
    } as any);

    await expect(
      caller.save({
        key: HOME_BENEFITS_KEY,
        valueJson: { items: [{ title: "부족", desc: "설명", enabled: true }] },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  it("save: site_verification 에 \"><script> 값 → BAD_REQUEST", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    const caller = systemConfigsRouter.createCaller({
      user: { role: "super_admin", openId: "pres-1", email: "pres@coway.kr" } as any,
    } as any);

    await expect(
      caller.save({
        key: SITE_VERIFICATION_KEY,
        valueJson: { google: '"><script>alert(1)</script>' },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  it("save: site_verification 을 president 로 save → FORBIDDEN 및 setSystemConfig 0회", async () => {
    const setConfigSpy = vi.spyOn(dbMod, "setSystemConfig").mockResolvedValue(undefined as any);
    const caller = systemConfigsRouter.createCaller({
      user: { role: "president", openId: "pres-1", email: "pres@coway.kr" } as any,
    } as any);

    await expect(
      caller.save({
        key: SITE_VERIFICATION_KEY,
        valueJson: { google: '"><script>alert(1)</script>' },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(setConfigSpy).not.toHaveBeenCalled();
  });

  it("기본값(설정 없음)일 때 혜택 칸 enabled = [false,true,true]", () => {
    expect(DEFAULT_HOME_BENEFITS.items.map((i) => i.enabled)).toEqual([false, true, true]);
  });
});
