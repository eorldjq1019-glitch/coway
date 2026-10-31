import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("PL-LP8A Admin names & labels verification", () => {
  const readSrc = (relPath: string) => {
    return fs.readFileSync(path.resolve(__dirname, relPath), "utf-8");
  };

  it("AdminPartnerHub has updated titles and tab names", () => {
    const content = readSrc("AdminPartnerHub.tsx");
    expect(content).not.toContain("장팀장렌탈 운영 허브");
    expect(content).not.toContain("장팀장렌탈 리크루팅 & 운영 설정 허브");
    expect(content).not.toContain("콘텐츠 스튜디오");
    expect(content).toContain("장팀장렌탈 운영");
    expect(content).toContain("공개 콘텐츠");
  });

  it("AdminPartnerContent has updated header", () => {
    const content = readSrc("AdminPartnerContent.tsx");
    expect(content).not.toContain("콘텐츠 스튜디오");
    expect(content).toContain("공개 콘텐츠");
  });

  it("AdminPartnerSiteSettings has updated description and placeholder", () => {
    const content = readSrc("AdminPartnerSiteSettings.tsx");
    expect(content).not.toContain("공개 장팀장렌탈 페이지의 채널, 히어로 수익 수치 및 수수료 정책");
    expect(content).toContain("장팀장렌탈 사이트의 첫 화면 문구·연락 방법·카카오 채널·신청 요일을 설정합니다.");
    expect(content).not.toContain('최고 수익: <input type="text" value={heroTopEarning} onChange={(e) => setHeroTopEarning(e.target.value)} placeholder="https://pf.kakao.com/...');
    expect(content).toContain('placeholder="예: 월 320만원"');
  });

  it("FunnelBars has updated completion label", () => {
    const content = readSrc("../components/admin/charts/FunnelBars.tsx");
    expect(content).not.toContain("파트너스 지원 완료");
    expect(content).toContain("장팀장렌탈 지원 완료");
  });

  it("AdminPartnerAnalytics and Campaigns have updated site label", () => {
    const analytics = readSrc("AdminPartnerAnalytics.tsx");
    expect(analytics).not.toContain("파트너 사이트");
    expect(analytics).toContain("장팀장렌탈 사이트");

    const campaigns = readSrc("AdminPartnerCampaigns.tsx");
    expect(campaigns).not.toContain("파트너 사이트");
    expect(campaigns).toContain("장팀장렌탈 사이트");
  });

  it("AdminCustomers has updated title and subtitle", () => {
    const content = readSrc("AdminCustomers.tsx");
    expect(content).not.toContain("상담 관리 & 시스템 연동");
    expect(content).not.toContain("상담 전환 및 시스템 운영 관리");
    expect(content).not.toContain("결합할인·제휴카드 CMS, 개발자 전용 API 연동을 관리합니다");
    expect(content).toContain("상담 관리");
    expect(content).toContain("상담 진행 현황·고객 목록·방문 설치 일정을 관리합니다.");
  });

  it("AdminPartnerHeroSection has simplified loading text", () => {
    const content = readSrc("../components/admin/AdminPartnerHeroSection.tsx");
    expect(content).not.toContain("Firestore 데이터를 확인하고 있습니다");
    expect(content).toContain("불러오는 중입니다");
  });

  it("AdminPricingRules has updated tab name", () => {
    const content = readSrc("AdminPricingRules.tsx");
    expect(content).not.toContain("전역 정책 & 특판코드");
    expect(content).toContain("공통 할인 정책·특판 코드");
  });

  it("adminNavGroups has unified label conventions", () => {
    const nav = readSrc("../lib/adminNavGroups.ts");
    expect(nav).not.toContain("추천인 실적 & 정산");
    expect(nav).not.toContain("직원 승인·권한·OTP");
    expect(nav).toContain("추천인 실적·정산");
    expect(nav).toContain("직원 승인·권한·2단계 인증");

    const koJson = readSrc("../locales/ko.json");
    expect(koJson).not.toContain("추천인 실적 & 정산");
    expect(koJson).not.toContain("직원 승인·권한·OTP");
    expect(koJson).toContain("추천인 실적·정산");
    expect(koJson).toContain("직원 승인·권한·2단계 인증");

    const referral = readSrc("AdminReferralPerformance.tsx");
    expect(referral).not.toContain("추천인 실적 & 정산");
    expect(referral).toContain("추천인 실적·정산");
  });

  it("AdminShell does not render fake system normal indicator", () => {
    const content = readSrc("AdminShell.tsx");
    expect(content).not.toContain("시스템 정상");
  });
});
