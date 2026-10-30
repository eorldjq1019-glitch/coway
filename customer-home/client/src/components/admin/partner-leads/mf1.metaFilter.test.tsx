// @vitest-environment jsdom
import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, renderHook, act, cleanup } from "@testing-library/react";
import { isMetaLead } from "./leadFilterUtils";
import { usePartnerLeadFilters } from "./usePartnerLeadFilters";
import { PartnerLeadFilterChips } from "./PartnerLeadFilterChips";

describe("PL-MF1 isMetaLead", () => {
  it("utmSource 가 meta·facebook·fb·instagram·ig(대소문자 무시, 앞뒤 공백 무시)면 true, 그 외·null 은 false", () => {
    expect(isMetaLead({ utmSource: "meta" })).toBe(true);
    expect(isMetaLead({ utmSource: "META" })).toBe(true);
    expect(isMetaLead({ utmSource: "  facebook  " })).toBe(true);
    expect(isMetaLead({ utmSource: "FB" })).toBe(true);
    expect(isMetaLead({ utmSource: "Instagram" })).toBe(true);
    expect(isMetaLead({ utmSource: "IG" })).toBe(true);

    expect(isMetaLead({ utmSource: "google" })).toBe(false);
    expect(isMetaLead({ utmSource: "naver" })).toBe(false);
    expect(isMetaLead({ utmSource: "" })).toBe(false);
    expect(isMetaLead({ utmSource: null })).toBe(false);
    expect(isMetaLead({})).toBe(false);
  });
});

describe("PL-MF1 usePartnerLeadFilters sourceFilter and counts.meta", () => {
  const dummyLeads = [
    { id: "1", name: "홍길동", phone: "010-1111-2222", status: "new", priority: "normal", utmSource: "meta" },
    { id: "2", name: "김철수", phone: "010-2222-3333", status: "new", priority: "normal", utmSource: "instagram" },
    { id: "3", name: "이영희", phone: "010-3333-4444", status: "new", priority: "normal", utmSource: "google" },
    { id: "4", name: "박영수", phone: "010-4444-5555", status: "new", priority: "normal", utmSource: null },
  ];

  it("유입 필터 'meta'를 걸면 Meta 지원자만 남고, counts.meta는 다른 필터 기준 Meta 건수", () => {
    const { result } = renderHook(() =>
      usePartnerLeadFilters(dummyLeads as any)
    );

    expect(result.current.counts.meta).toBe(2);
    expect(result.current.filteredLeads.length).toBe(4);

    act(() => {
      result.current.setSourceFilter("meta");
    });

    expect(result.current.filteredLeads.length).toBe(2);
    expect(result.current.filteredLeads.map((l) => l.name)).toEqual(["홍길동", "김철수"]);
    expect(result.current.counts.meta).toBe(2);
  });
});

describe("PL-MF1 PartnerLeadFilterChips UI", () => {
  it("칩 영역에 'Meta 유입 N명' 이 보이고 'Meta 광고' 칩을 누르면 필터가 바뀐다", () => {
    let source = "all";
    const onSourceChange = (val: "all" | "meta") => { source = val; };

    const { rerender } = render(
      <PartnerLeadFilterChips
        staffList={[]}
        assigneeFilter="all"
        onAssigneeChange={() => {}}
        priorityFilter="all"
        onPriorityChange={() => {}}
        resultTypeFilter="all"
        onResultTypeChange={() => {}}
        query=""
        onQueryChange={() => {}}
        sortOrder="latest"
        onSortOrderChange={() => {}}
        onReset={() => {}}
        isFiltered={false}
        sourceFilter={source as any}
        onSourceFilterChange={onSourceChange}
        metaCount={5}
      />
    );

    expect(screen.getByText(/Meta 유입 5명/)).toBeTruthy();

    const metaChip = screen.getByRole("button", { name: /Meta 광고/ });
    fireEvent.click(metaChip);
    expect(source).toBe("meta");

    rerender(
      <PartnerLeadFilterChips
        staffList={[]}
        assigneeFilter="all"
        onAssigneeChange={() => {}}
        priorityFilter="all"
        onPriorityChange={() => {}}
        resultTypeFilter="all"
        onResultTypeChange={() => {}}
        query=""
        onQueryChange={() => {}}
        sortOrder="latest"
        onSortOrderChange={() => {}}
        onReset={() => {}}
        isFiltered={false}
        sourceFilter="meta"
        onSourceFilterChange={onSourceChange}
        metaCount={5}
      />
    );
  });

  it("선택된 칩의 style.color는 var(--admin-on-accent)이고 #fff 또는 white가 아니다", () => {
    cleanup();
    const { getByRole } = render(
      <PartnerLeadFilterChips
        staffList={[]}
        assigneeFilter="all"
        onAssigneeChange={() => {}}
        priorityFilter="all"
        onPriorityChange={() => {}}
        resultTypeFilter="all"
        onResultTypeChange={() => {}}
        query=""
        onQueryChange={() => {}}
        sortOrder="latest"
        onSortOrderChange={() => {}}
        onReset={() => {}}
        isFiltered={false}
        sourceFilter="meta"
        onSourceFilterChange={() => {}}
        metaCount={5}
      />
    );

    const activeChip = getByRole("button", { name: /Meta 광고/ });
    expect(activeChip.style.color).toBe("var(--admin-on-accent)");
    expect(activeChip.style.color).not.toBe("#fff");
    expect(activeChip.style.color).not.toBe("white");
  });
});
