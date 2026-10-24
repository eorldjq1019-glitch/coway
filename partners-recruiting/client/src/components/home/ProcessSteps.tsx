import React from "react";

export function ProcessSteps() {
  return (
    <section id="strength" className="py-14 px-4 max-w-[1168px] mx-auto" aria-label="활동 절차">
      <div className="text-center mb-8">
        <span className="inline-block px-3 py-1 rounded-xl bg-muted text-foreground text-xs font-bold mb-2 border border-border">
          활동 절차
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
          간편한 3단계 활동 절차
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-background border border-border p-6 shadow-[var(--shadow-subtle)] flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-muted-foreground block mb-1">01 상담신청</span>
            <strong className="text-base font-bold text-foreground block mb-2">전담 매니저 배정</strong>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed m-0">
              담당자가 배정되어 담당자 안내부터 수수료 발생까지 도와줄 거예요!
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-background border border-border p-6 shadow-[var(--shadow-subtle)] flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-muted-foreground block mb-1">02 지점 담당자 안내</span>
            <strong className="text-base font-bold text-foreground block mb-2">계약 및 시작 자료</strong>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed m-0">
              계약과 시작 자료를 담당자가 직접 안내해요.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-background border border-border p-6 shadow-[var(--shadow-subtle)] flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-muted-foreground block mb-1">03 수익창출</span>
            <strong className="text-base font-bold text-foreground block mb-2">전용 앱으로 렌탈 접수</strong>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed m-0">
              고객이 렌탈을 원하면 전용 앱으로 바로 접수해요. 앱 사용법은 담당자가 알려 드려요.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
