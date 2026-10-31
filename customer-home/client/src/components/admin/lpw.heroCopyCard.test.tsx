/**
 * @vitest-environment jsdom
 */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AdminPartnerHeroCopyCard } from "./AdminPartnerHeroCopyCard";

describe("AdminPartnerHeroCopyCard (PL-LPW)", () => {
  it("카드의 비우면 기본 문구 3줄이 새 기본 문구와 같고, 칸 설명과 placeholder도 새 문구/형식을 따른다", () => {
    const noop = vi.fn();
    render(
      <AdminPartnerHeroCopyCard
        heroEyebrow=""
        onChangeEyebrow={noop}
        heroHeadline=""
        onChangeHeadline={noop}
        heroStatLine=""
        onChangeStatLine={noop}
      />
    );

    // 1. 비우면 기본 문구 3줄 (큰 제목, 아랫줄은 줄바꿈을 공백으로)
    expect(screen.getByText("비우면 기본 문구: 가전렌탈 장팀장렌탈")).toBeTruthy();
    expect(
      screen.getByText("비우면 기본 문구: 약정 끝난 정수기, 소개만 해도 수수료.")
    ).toBeTruthy();
    expect(
      screen.getByText(
        "비우면 기본 문구: 내가 소개한 고객이 렌탈 계약을 하면 그 건의 수수료를 받아요. 제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요."
      )
    ).toBeTruthy();

    // 2. 칸 설명에 "로고 옆", "둘째 줄은 금색", "제목 아래" 가 보인다
    expect(screen.getByText(/로고 옆/)).toBeTruthy();
    expect(screen.getByText(/둘째 줄은 금색/)).toBeTruthy();
    expect(screen.getByText(/제목 아래/)).toBeTruthy();

    // 3. 안내 문구
    expect(
      screen.getByText(/Enter 로 줄을 나누면 둘째 줄이 금색으로 바뀝니다\./)
    ).toBeTruthy();

    // 4. placeholder
    const eyebrowInput = screen.getByPlaceholderText(/가전렌탈 장팀장렌탈/);
    expect(eyebrowInput).toBeTruthy();

    const headlineTextarea = screen.getByPlaceholderText(/약정 끝난 정수기/);
    expect(headlineTextarea).toBeTruthy();

    const statLineInput = screen.getByPlaceholderText(/내가 소개한 고객이 렌탈 계약을 하면/);
    expect(statLineInput).toBeTruthy();
  });
});

