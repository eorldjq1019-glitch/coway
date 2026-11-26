import React, { useState } from "react";
import { BUSINESS_INFO_DEFAULTS } from "@shared/businessInfoDefaults";
import { LandingText } from "@/components/landing/LandingText";
import { trpc } from "@/lib/trpc";
import { V3_FAQ } from "./v3Data";

/** 09 자주 묻는 질문 — 한 번에 하나만 펼침, + 45° 회전 */
export function V3Faq() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="faq">
      <h2>자주 묻는 질문</h2>
      <div className="faq-box">
        {V3_FAQ.map(([q, a], i) => (
          <div className={`faq-item${open === i ? " open" : ""}`} key={q}>
            <button className="faq-q" type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
              <span>{q}</span><i>+</i>
            </button>
            <div className="faq-a">{a}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 11 상담 전 확인사항 */
export function V3Check() {
  return (
    <section className="check center">
      <span className="chip blue">상담 전 확인사항</span>
      <h2 className="sec-title"><span>두 가지만</span> 확인하면<br />상담이 빨라집니다</h2>
      <p className="sub">지금 쓰고 계신 정수기 정보를 미리 확인해 주세요.</p>
      <div style={{ textAlign: "left" }}>
        <div className="citem"><i>💧</i><strong>현재 사용 중인 정수기 브랜드</strong></div>
        <div className="citem"><i>📅</i><strong>기존 정수기 약정 만료 여부</strong></div>
        <div className="cinfo"><b>!</b><span>약정(의무사용기간) 만료일, 잔여 계약기간, 중도 해지 시 위약금까지 확인해 주시면 더 정확한 견적을 안내드릴 수 있습니다.</span></div>
      </div>
    </section>
  );
}

/** 12 푸터 — 사업자 정보는 관리자 설정(businessInfo), 없으면 앱 기본값. 약관 링크는 이 앱의 /privacy · /terms */
export function V3Footer() {
  const { data } = trpc.public.config.useQuery();
  const raw = (data as any)?.businessInfo ?? {};
  const pick = (k: keyof typeof BUSINESS_INFO_DEFAULTS) => String(raw[k] ?? "").trim() || BUSINESS_INFO_DEFAULTS[k];
  const company = pick("companyName");
  const rows: [string, string][] = [["사업자등록번호", pick("bizNumber")], ["통신판매업 신고번호", pick("mailOrderNumber")], ["주소", pick("address")], ["고객센터", pick("csPhone")], ["이메일", pick("email")]];
  return (
    <footer className="ft">
      <strong>{company} &nbsp;|&nbsp; 대표: {pick("ceoName")}</strong>
      <p className="biz">{rows.filter(([, v]) => v).map(([k, v], i) => <React.Fragment key={k}>{i > 0 && <br />}{k}: {v}</React.Fragment>)}</p>
      <p className="links"><a href="/privacy">개인정보처리방침</a> &nbsp;|&nbsp; <a href="/terms">이용약관</a></p>
      <p className="copy">© 2026 {company}. All rights reserved.</p>
    </footer>
  );
}

/** 하단 고정 CTA */
export function V3Sticky({ onCounsel }: { onCounsel: () => void }) {
  return (
    <div className="sticky">
      <span className="bubble">상담 신청 시 조건 안내</span>
      <button className="go" type="button" id="v3Bar" data-ev="cta_bar" onClick={onCounsel}><LandingText k="v3.bar.cta" /> &nbsp;›</button>
    </div>
  );
}
