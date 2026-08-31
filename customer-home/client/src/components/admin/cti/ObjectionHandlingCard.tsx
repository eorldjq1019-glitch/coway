import React, { useState } from "react";
import { ShieldCheck, Copy, Check, Sparkles, AlertCircle } from "lucide-react";

export interface ObjectionScript {
  type: "price" | "competitor" | "contract" | "care";
  title: string;
  tag: string;
  script: string;
  proof: string;
}

const OBJECTION_SCRIPTS: ObjectionScript[] = [
  {
    type: "price",
    title: "가격 부담 / 비싸다고 느낄 때",
    tag: "하루 990원 💧",
    script: "고객님, 시중 500ml 생수 한 병도 1,000원이 넘는데, 코웨이 아이콘 정수기는 하루 약 990원(제휴카드 적용 시)으로 온 가족이 무제한 깨끗한 물을 드실 수 있습니다.",
    proof: "제휴카드 전월 30만원 시 월 1.5만원 즉시 청구할인 적용",
  },
  {
    type: "competitor",
    title: "타사 제품과 비교 문의 시",
    tag: "99.9% 나노트랩",
    script: "타사 필터는 기본 중금속만 거르지만, 코웨이 나노트랩/RO 필터는 미세플라스틱과 바이러스까지 99.9% 완벽하게 여과해 한국환경공단 공식 인증을 받았습니다.",
    proof: "KCL 한국건설생활환경시험연구원 공식 성적서 보유",
  },
  {
    type: "care",
    title: "자가관리 vs 방문관리 고민 시",
    tag: "원클릭 교체",
    script: "자가관리는 도구 없이 3초 만에 쏙 빼서 꽂기만 하면 되며, 필터 교체 시기마다 집 앞으로 무상 자동 배송해 드려 가장 편리하고 저렴합니다.",
    proof: "자가관리 선택 시 월 렌탈료 3,000원 추가 할인 혜택",
  },
];

export function ObjectionHandlingCard() {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleCopy = (script: string, idx: number) => {
    navigator.clipboard.writeText(script);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  return (
    <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-xl text-slate-100 shadow-lg">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
          <Sparkles size={14} />
          <span>실시간 세일즈 거절 극복 RAG 솔루션</span>
        </div>
        <span className="text-[10px] text-slate-400 px-1.5 py-0.5 bg-slate-800 rounded">1클릭 복사</span>
      </div>

      <div className="space-y-2">
        {OBJECTION_SCRIPTS.map((item, idx) => (
          <div key={item.type} className="p-2.5 bg-slate-800/60 border border-slate-700/50 rounded-lg text-xs">
            <div className="flex items-center justify-between mb-1">
              <span className="font-semibold text-slate-200">{item.title}</span>
              <span className="text-[10px] text-cyan-300 font-medium bg-cyan-950/60 px-1.5 py-0.5 rounded border border-cyan-800/40">
                {item.tag}
              </span>
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed mb-2 bg-slate-950/40 p-2 rounded border border-slate-800">
              "{item.script}"
            </p>
            <div className="flex items-center justify-between pt-1 border-t border-slate-700/40 text-[10px] text-slate-400">
              <span className="flex items-center gap-1">
                <ShieldCheck size={11} className="text-emerald-400" />
                {item.proof}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(item.script, idx)}
                className="flex items-center gap-1 px-2 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded transition-colors"
              >
                {copiedIdx === idx ? (
                  <><Check size={11} /> 복사됨</>
                ) : (
                  <><Copy size={11} /> 스크립트 복사</>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
