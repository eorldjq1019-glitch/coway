// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { OpsDailyChart } from "./OpsDailyChart";
import { OpsChannelTable } from "./OpsChannelTable";

describe("PL-OPS1: 상담 성과 분석 화면 표기 검증", () => {
  it("(a) OpsDailyChart 에 daily 두 날 visitors 20·21 을 주면 화면에 '41' 이 없고 방문자 범례 글자는 있다", () => {
    const daily = [
      { date: "2026-10-15", visitors: 20, leads: 5, won: 2 },
      { date: "2026-10-16", visitors: 21, leads: 3, won: 1 },
    ];
    render(<OpsDailyChart daily={daily} />);

    // 방문자 범례 글자 존재 확인
    expect(screen.getByText(/방문자/)).toBeTruthy();
    // 합계 '41' 은 화면 어디에도 없어야 함
    expect(screen.queryByText(/41/)).toBeNull();
  });

  it("(b) OpsChannelTable 에 channels [{channel:'store',label:'store',leads:1,won:1}] 를 주면 '스토어 사이트' 가 보이고 '(store)'·'기타(store)' 글자는 없다", () => {
    const channels = [
      { channel: "store", label: "store", leads: 1, won: 1 },
    ];
    render(<OpsChannelTable channels={channels} />);

    expect(screen.getByText("스토어 사이트")).toBeTruthy();
    expect(screen.queryByText("(store)")).toBeNull();
    expect(screen.queryByText(/기타\(store\)/)).toBeNull();
  });

  it("(c) 모르는 코드 'zzz' 는 '기타(zzz)' 한 번만(뒤에 '(zzz)' 중복 없음)", () => {
    const channels = [
      { channel: "zzz", label: "zzz", leads: 1, won: 1 },
    ];
    const { container } = render(<OpsChannelTable channels={channels} />);

    // '기타(zzz)' 가 있어야 함
    expect(screen.getByText("기타(zzz)")).toBeTruthy();
    // container 텍스트에서 'zzz' 출현 횟수나 중복 '(zzz)' 태그가 없는지 확인
    // 기존에는 <td>기타(zzz)<span ...>(zzz)</span></td> 로 두 번 나왔음
    const textContent = container.textContent || "";
    const matches = textContent.match(/zzz/g) || [];
    expect(matches.length).toBe(1);
    expect(screen.queryByText("(zzz)")).toBeNull();
  });
});
