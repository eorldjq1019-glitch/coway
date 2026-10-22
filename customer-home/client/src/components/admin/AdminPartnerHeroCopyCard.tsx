import React from "react";

interface AdminPartnerHeroCopyCardProps {
  heroEyebrow: string;
  onChangeEyebrow: (value: string) => void;
  heroHeadline: string;
  onChangeHeadline: (value: string) => void;
  heroStatLine: string;
  onChangeStatLine: (value: string) => void;
}

const DEFAULT_EYEBROW = "코웨이 공식 세컨드잡 모집";
const DEFAULT_HEADLINE = "상담만 연결해도\n쌓이는 수수료";
const DEFAULT_STAT_LINE = "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 세컨드잡 회원";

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
            <span>윗줄 (eyebrow)</span>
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
          <small style={{ fontSize: "0.75rem", color: "var(--admin-text-muted, #5f5f5f)" }}>비우면 기본 문구: {DEFAULT_EYEBROW}</small>
        </label>

        <label style={{ fontSize: "0.85rem", fontWeight: 500, display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>큰 제목 (headline)</span>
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
            <small style={{ fontSize: "0.75rem", color: "var(--admin-accent-text, #3b82f6)" }}>Enter 로 줄을 나눌 수 있습니다. 마지막 단어는 색이 바뀝니다.</small>
            <small style={{ fontSize: "0.75rem", color: "var(--admin-text-muted, #5f5f5f)" }}>비우면 기본 문구: {DEFAULT_HEADLINE.replace("\n", " ")}</small>
          </div>
        </label>

        <label style={{ fontSize: "0.85rem", fontWeight: 500, display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>아랫줄 (statLine)</span>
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
          <small style={{ fontSize: "0.75rem", color: "var(--admin-text-muted, #5f5f5f)" }}>비우면 기본 문구: {DEFAULT_STAT_LINE}</small>
        </label>
      </div>
    </section>
  );
}
