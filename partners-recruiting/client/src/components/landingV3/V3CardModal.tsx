import React from "react";
import { V3_IMG } from "./v3Data";

/** 제휴카드 혜택 모달 — goodlife.cowaymall.co.kr/content/eventCard 본문 이미지 (200KB 한도로 두 장 나눔) */
export function V3CardModal({ open, onClose, onCounsel }: { open: boolean; onClose: () => void; onCounsel: () => void }) {
  if (!open) return null;
  return (
    <div className="card-modal show" role="dialog" aria-modal="true" aria-label="코웨이 제휴카드 할인혜택 안내">
      <div className="dim" onClick={onClose} />
      <div className="sheet">
        <div className="bar">제휴카드 혜택<button type="button" aria-label="닫기" onClick={onClose} /></div>
        <div className="body">
          <img src={`${V3_IMG}/modal/event-card-1.webp`} alt="코웨이 제휴카드 할인혜택 안내 — 신한·삼성·현대·우리 카드별 사용실적에 따른 렌탈료 할인" />
          <img src={`${V3_IMG}/modal/event-card-2.webp`} alt="" />
        </div>
        <div className="foot">
          <button type="button" onClick={onClose}>닫기</button>
          <button type="button" onClick={() => { onClose(); onCounsel(); }}>상담 신청하기</button>
        </div>
      </div>
    </div>
  );
}
