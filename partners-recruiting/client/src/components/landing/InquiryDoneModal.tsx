import React, { useEffect, useRef } from "react";

export interface InquiryDoneModalSummary {
  name: string;
  phone: string;
  time: string;
  via: string;
}

export interface InquiryDoneModalProps {
  open: boolean;
  state: "sent" | "existing";
  summary: InquiryDoneModalSummary;
  onClose: () => void;
}

function getParticle(word: string): string {
  if (!word) return "로";
  const lastChar = word.trim().slice(-1);
  const code = lastChar.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const hasJongseong = (code - 0xac00) % 28 !== 0;
    return hasJongseong ? "으로" : "로";
  }
  return "로";
}

export function InquiryDoneModal({ open, state, summary, onClose }: InquiryDoneModalProps) {
  const confirmBtnRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add("lp-lock");
    confirmBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseRef.current();
      } else if (e.key === "Tab") {
        e.preventDefault();
        confirmBtnRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.documentElement.classList.remove("lp-lock");
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const isExisting = state === "existing";
  const title = isExisting ? "이미 접수된 신청이에요" : "신청을 완료했습니다";
  const particle = getParticle(summary.via);
  let description: string;
  if (isExisting) {
    description = "담당자가 확인 후 연락드릴게요.";
  } else if (summary.time === "시간 조율 희망") {
    description = `담당자가 ${summary.via}${particle} 연락해 편한 시간을 맞춰 드릴게요. 신청만으로 가입·결제되지 않아요.`;
  } else {
    description = `${summary.time}에 ${summary.via}${particle} 담당자가 연락드릴게요. 신청만으로 가입·결제되지 않아요.`;
  }

  return (
    <>
      <div className="dm-dim is-on" onClick={onClose} />
      <section
        className="dm is-on"
        ref={modalRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dmTitle"
        aria-describedby="dmDesc"
      >
        <div className="dm__ico" aria-hidden="true">
          ✓
        </div>
        <h2 id="dmTitle">{title}</h2>
        <p id="dmDesc">{description}</p>
        <dl>
          <dt>이름</dt>
          <dd>{summary.name}</dd>
          <dt>연락처</dt>
          <dd>{summary.phone}</dd>
          <dt>희망 시간</dt>
          <dd>{summary.time}</dd>
          <dt>연락 방법</dt>
          <dd>{summary.via}</dd>
        </dl>
        <div className="dm__btns">
          <button
            ref={confirmBtnRef}
            className="btn btn--primary"
            type="button"
            onClick={onClose}
          >
            확인
          </button>
        </div>
      </section>
    </>
  );
}
