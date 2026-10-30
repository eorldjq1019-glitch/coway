import React from "react";
import { trpc } from "@/lib/trpc";
import { BUSINESS_INFO_DEFAULTS } from "@shared/businessInfoDefaults";
import { DoodleCrewFooter } from "./doodle/DoodleCrewFooter";
import type { CrewMember, DoodleKind } from "./doodle/types";
import { buildFooterColumns } from "./landingFooterLinks";
import "@/styles/landing-footer.css";

const CREW: CrewMember[] = [
  { kind: "purifier", letter: 0, seat: "front", offset: -0.36, name: "정수기", says: "약정 끝났으면 혜택부터 확인!" },
  { kind: "humidifier", letter: 1, seat: "top", offset: 0, name: "가습기", says: "촉촉하게 소개만 해 주세요~" },
  { kind: "aircleaner", letter: 2, seat: "behind", offset: 0, name: "공기청정기", says: "가입비 0원, 공기처럼 가볍게." },
  { kind: "foodwaste", letter: 3, seat: "top", offset: 0.05, name: "음식물처리기", says: "모집 수당? 그런 건 없어요." },
  { kind: "drop", letter: 4, seat: "front", offset: 0.42, name: "물방울", says: "상담 신청은 무료예요!" },
];

const DOODLES: DoodleKind[] = ["drop", "bubble", "sparkle", "drop", "star", "bubble", "drop", "heart"];

export interface LandingFooterProps {
  className?: string;
  hide?: {
    calc?: boolean;
    reviews?: boolean;
    what?: boolean;
    faq?: boolean;
  };
}

export function LandingFooter({ className = "", hide }: LandingFooterProps) {
  const { data } = trpc.public.config.useQuery();
  const rawCustomerSiteUrl = import.meta.env.VITE_CUSTOMER_SITE_URL || "";
  const biz = data?.businessInfo;
  const companyName = (biz?.companyName?.trim() || BUSINESS_INFO_DEFAULTS.companyName).trim();

  const columns = React.useMemo(
    () =>
      buildFooterColumns({
        biz,
        customerSiteUrl: rawCustomerSiteUrl,
        hide,
      }),
    [biz, rawCustomerSiteUrl, hide],
  );

  return (
    <DoodleCrewFooter
      className={className}
      wordmark="장팀장렌탈"
      brand={companyName}
      blurb="코웨이 더좋은 공식대리점 활동자가 운영하는 안내 페이지이며, 코웨이 본사가 운영하는 페이지가 아닙니다."
      tagline=""
      columns={columns}
      actions={[]}
      copyright={`© 2026 ${companyName}. 수수료·수입은 개인마다 다르며 보장되지 않습니다.`}
      legal={[]}
      socials={[]}
      crew={CREW}
      doodles={DOODLES}
      doodleCount={10}
      preset="paper"
      palette={{ background: "#F7F8FB", ink: "#1B1C1F", accent: "#4154FF" }}
      fontFamily={'"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif'}
      serifFamily={'"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif'}
      tracking={-0.03}
      backToTop={false}
      height="640px"
    />
  );
}

export default LandingFooter;
