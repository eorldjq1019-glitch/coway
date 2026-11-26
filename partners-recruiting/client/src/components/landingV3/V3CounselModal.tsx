import React, { useEffect, useState } from "react";
import { privacyConsentSections } from "@shared/privacyConsent";
import { V3_INTERESTS } from "./v3Data";
import { canSubmitV3, type V3CounselForm } from "./useV3Counsel";

/** 동의 문구는 앱 방침(privacyConsentSections · 서버가 기록하는 버전)과 같은 글. 샘플처럼 핵심 구절만 굵게·밑줄 */
function emphasize(text: string, em?: string): React.ReactNode {
  const i = em ? text.indexOf(em) : -1;
  if (!em || i < 0) return text;
  return <>{text.slice(0, i)}<strong><u>{em}</u></strong>{text.slice(i + em.length)}</>;
}

export const emptyV3Form = (): V3CounselForm => ({ name: "", p1: "010", p2: "", p3: "", interests: [], memo: "", agree: false, company: "" });

/** 제품 상담 신청서 모달 — 샘플(goodlife.cowaymall.co.kr .cta-popup-noProduct) 마크업·동작 그대로 */
export function V3CounselModal({ open, initial, done, message, pending, onSubmit, onClose }: {
  open: boolean; initial: V3CounselForm; done: boolean; message: string; pending: boolean;
  onSubmit: (f: V3CounselForm) => void; onClose: () => void;
}) {
  const [f, setF] = useState<V3CounselForm>(initial);
  const [termsOpen, setTermsOpen] = useState(false);
  const [focus, setFocus] = useState("");
  useEffect(() => { if (open) { setF(initial); setTermsOpen(false); } }, [open, initial]);
  if (!open) return null;

  const set = (patch: Partial<V3CounselForm>) => setF((prev) => ({ ...prev, ...patch }));
  const ok = canSubmitV3(f) && !pending;
  const box = (key: string) => `grey-box input-box${focus === key ? " active" : ""}`;
  const onFocus = (key: string) => () => setFocus(key);
  const onBlur = () => setFocus("");
  const toggleInterest = (v: string, checked: boolean) =>
    set({ interests: checked ? [...f.interests.filter((x) => x !== v), v] : f.interests.filter((x) => x !== v) });

  return (
    <div className="cta-popup-noProduct footer-common-popup cta-popup" id="counsel" role="dialog" aria-modal="true" aria-label="제품 상담 신청서" style={{ display: "block" }}>
      <div className="common-terms-box">
        <button className="cross-icons ir_pm do-close-popup" type="button" onClick={onClose}>제품 상담 신청서 cta 팝업창닫기</button>
        <p className="title">제품 상담 신청서</p>
        <div className="cta-main-box" style={{ paddingTop: 10 }}>
          {!done && (
            <form className="cta-submit-form" autoComplete="off" noValidate onSubmit={(e) => { e.preventDefault(); if (ok) onSubmit(f); }}>
              <input className="hp" type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.company} onChange={(e) => set({ company: e.target.value })} />
              <p className="mini-tit">상담 신청자 정보</p>
              <section className={box("name")}>
                <p className="label require">이름</p>
                <p><input className="inputs nameOnly" type="text" name="wr_name" placeholder="이름을 입력해주세요." maxLength={9} value={f.name}
                  onFocus={onFocus("name")} onBlur={onBlur} onChange={(e) => set({ name: e.target.value.replace(/[^ㄱ-힣a-zA-Z]/g, "") })} /></p>
              </section>
              <section className={box("phone")}>
                <p className="label require">연락처</p>
                <p className="call-wrap">
                  <select name="wr_1" className="input-call-01" value={f.p1} onChange={(e) => set({ p1: e.target.value })}>
                    {["010", "011", "016", "017", "018", "019"].map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <input className="inputs input-call-02" name="wr_2" type="text" inputMode="numeric" placeholder="0000" maxLength={4} value={f.p2}
                    onFocus={onFocus("phone")} onBlur={onBlur} onChange={(e) => set({ p2: e.target.value.replace(/[^0-9]/g, "") })} />
                  <span className="dash">-</span>
                  <input className="inputs input-call-03" name="wr_3" type="text" inputMode="numeric" placeholder="0000" maxLength={4} value={f.p3}
                    onFocus={onFocus("phone")} onBlur={onBlur} onChange={(e) => set({ p3: e.target.value.replace(/[^0-9]/g, "") })} />
                </p>
              </section>
              <section className="grey-box input-box">
                <p className="label require">관심상품 (중복선택 가능)</p>
                <p style={{ paddingTop: 10 }}>
                  {V3_INTERESTS.map((v, i) => (
                    <React.Fragment key={v}>
                      <input type="checkbox" id={`cta_chk${i + 1}`} className="custom-checkbox select7" value={v} checked={f.interests.includes(v)} onChange={(e) => toggleInterest(v, e.target.checked)} />
                      <label htmlFor={`cta_chk${i + 1}`} className="custom-label"><span className="custom-box" />{v}</label>{" "}
                    </React.Fragment>
                  ))}
                </p>
              </section>
              <section className={box("memo")}>
                <p className="label">메모사항</p>
                <p><input className="inputs" type="text" name="wr_content" maxLength={40} placeholder="ex) 관심상품, 연락가능 시간 등 (40자 제한)" value={f.memo}
                  onFocus={onFocus("memo")} onBlur={onBlur} onChange={(e) => set({ memo: e.target.value })} /></p>
              </section>
              <section className={`agree-terms-box${termsOpen ? " open" : ""}`} style={{ marginTop: 0 }}>
                <p className="top-line">
                  <input type="checkbox" id="agreeTerm-1" className="agreeTerm" checked={f.agree} onChange={(e) => set({ agree: e.target.checked })} />
                  <label htmlFor="agreeTerm-1">개인정보 수집 및 이용 동의<span className="require-txt">(필수)</span></label>
                  <span className={`terms-con-arrow${termsOpen ? " active" : ""}`} role="button" aria-label="동의 내용 펼치기" onClick={() => setTermsOpen(!termsOpen)} />
                </p>
                <ul className="terms-list" style={{ display: termsOpen ? "block" : "none" }}>
                  {privacyConsentSections.map((sec, i) => <li key={sec.title}>{i + 1}. {sec.title} : {emphasize(sec.content, sec.emphasis)}</li>)}
                </ul>
              </section>
              <button className={`submit-btn${ok ? " click-possible" : ""}`} type="submit" disabled={!ok} style={{ marginTop: 20 }}>제품 상담 신청하기</button>
              <p className="form-msg" role="alert">{message}</p>
            </form>
          )}
          {done && (
            <div className="complete-box" style={{ display: "block" }}>
              <p className="t1">제품상담 신청이 접수되었습니다.</p>
              <p className="t2">장팀장이 직접 확인 후<br />빠르게 연락드리겠습니다.</p>
              <button type="button" className="do-close-popup" onClick={onClose}>확인</button>
            </div>
          )}
        </div>
      </div>
      <div className="shadow" onClick={onClose} />
    </div>
  );
}
