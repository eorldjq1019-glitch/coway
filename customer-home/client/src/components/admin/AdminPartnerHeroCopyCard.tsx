import React from "react";

interface AdminPartnerHeroCopyCardProps {
  heroEyebrow: string;
  onChangeEyebrow: (value: string) => void;
  heroHeadline: string;
  onChangeHeadline: (value: string) => void;
  heroStatLine: string;
  onChangeStatLine: (value: string) => void;
}

const DEFAULT_EYEBROW = "가전렌탈 장팀장렌탈";
const DEFAULT_HEADLINE = "약정 끝난 정수기,\n소개만 해도 수수료.";
const DEFAULT_STAT_LINE =
  "내가 소개한 고객이 렌탈 계약을 하면 그 건의 수수료를 받아요.\n제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요.";

export function AdminPartnerHeroCopyCard({
  heroEyebrow,
  onChangeEyebrow,
  heroHeadline,
  onChangeHeadline,
  heroStatLine,
  onChangeStatLine,
}: AdminPartnerHeroCopyCardProps) {
  return (
    <section className="partner-section">
      <h2>첫 화면 문구</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.8rem", marginTop: "0.5rem" }}>
        <label style={{ fontSize: "0.85rem", fontWeight: 500, display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>윗줄 (로고 옆 작은 글자)</span>
            <span style={{ fontSize: "0.75rem", color: "var(--admin-text-muted, #5f5f5f)" }}>{heroEyebrow.length} / 40자</span>
          </div>
          <input
            type="text"
            value={heroEyebrow}
            onChange={(e) => onChangeEyebrow(e.target.value)}
            placeholder={DEFAULT_EYEBROW}
            maxLength={40}
            style={{ width: "100%", padding: "0.45rem", border: "1px solid var(--admin-card-border)", borderRadius: "6px", background: "var(--admin-card)", color: "var(--admin-text-main)" }}
          />
          <small style={{ fontSize: "0.75rem", color: "var(--admin-text-muted, #5f5f5f)" }}>비우면 기본 문구: {DEFAULT_EYEBROW.replace("\n", " ")}</small>
        </label>

        <label style={{ fontSize: "0.85rem", fontWeight: 500, display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>큰 제목 (Enter 로 줄을 나누면 둘째 줄은 금색)</span>
            <span style={{ fontSize: "0.75rem", color: "var(--admin-text-muted, #5f5f5f)" }}>{heroHeadline.length} / 40자</span>
          </div>
          <textarea
            rows={2}
            value={heroHeadline}
            onChange={(e) => onChangeHeadline(e.target.value)}
            placeholder={DEFAULT_HEADLINE}
            maxLength={40}
            style={{ width: "100%", padding: "0.45rem", border: "1px solid var(--admin-card-border)", borderRadius: "6px", background: "var(--admin-card)", color: "var(--admin-text-main)", resize: "vertical" }}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: "0.15rem" }}>
            <small style={{ fontSize: "0.75rem", color: "var(--admin-accent-text, #3b82f6)" }}>Enter 로 줄을 나누면 둘째 줄이 금색으로 바뀝니다.</small>
            <small style={{ fontSize: "0.75rem", color: "var(--admin-text-muted, #5f5f5f)" }}>비우면 기본 문구: {DEFAULT_HEADLINE.replace("\n", " ")}</small>
          </div>
        </label>

        <label style={{ fontSize: "0.85rem", fontWeight: 500, display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>아랫줄 (제목 아래 설명 문장)</span>
            <span style={{ fontSize: "0.75rem", color: "var(--admin-text-muted, #5f5f5f)" }}>{heroStatLine.length} / 80자</span>
          </div>
          <input
            type="text"
            value={heroStatLine}
            onChange={(e) => onChangeStatLine(e.target.value)}
            placeholder={DEFAULT_STAT_LINE}
            maxLength={80}
            style={{ width: "100%", padding: "0.45rem", border: "1px solid var(--admin-card-border)", borderRadius: "6px", background: "var(--admin-card)", color: "var(--admin-text-main)" }}
          />
          <small style={{ fontSize: "0.75rem", color: "var(--admin-text-muted, #5f5f5f)" }}>비우면 기본 문구: {DEFAULT_STAT_LINE.replace("\n", " ")}</small>
        </label>
      </div>
    </section>
  );
}
