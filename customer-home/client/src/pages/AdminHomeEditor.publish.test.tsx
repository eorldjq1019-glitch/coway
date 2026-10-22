// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, fireEvent, waitFor, cleanup, act } from "@testing-library/react";
import { AdminHomeEditorContent } from "./AdminHomeEditor";
import { HOME_EDITOR_TEXT } from "@/components/admin/home-editor/homeEditorTexts";
import { DEFAULT_HOME_LAYOUT } from "@shared/homeLayout";
import { toast } from "sonner";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("wouter", () => ({
  Link: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/admin/home-editor/useHomePreviewSync", () => ({
  useHomePreviewSync: vi.fn(),
}));

vi.mock("@/store/sections/HomeHeroSection", () => ({
  HomeHeroSection: () => <div data-section="hero">Hero</div>,
}));
vi.mock("@/store/sections/HomeCategoryShortcuts", () => ({
  HomeCategoryShortcuts: () => <div data-section="categoryShortcuts">Categories</div>,
}));
vi.mock("@/store/sections/HomeBestSection", () => ({
  HomeBestSection: () => <div data-section="best">Best</div>,
}));
vi.mock("@/store/sections/HomeRecommendSection", () => ({
  HomeRecommendSection: () => <div data-section="recommend">Recommend</div>,
}));
vi.mock("@/store/sections/HomeProductFinder", () => ({
  HomeProductFinder: () => <div data-section="productFinder">Finder</div>,
}));
vi.mock("@/store/sections/HomeReviewSection", () => ({
  HomeReviewSection: () => <div data-section="review">Review</div>,
}));
vi.mock("@/store/sections/HomeVideoSection", () => ({
  HomeVideoSection: () => <div data-section="video">Video</div>,
}));
vi.mock("@/store/sections/HomeBenefitSection", () => ({
  HomeBenefitSection: () => <div data-section="benefit">Benefit</div>,
}));
vi.mock("@/store/sections/HomeQuickConsult", () => ({
  HomeQuickConsult: () => <div data-section="quickConsult">QuickConsult</div>,
}));
vi.mock("@/store/sections/Reveal", () => ({
  Reveal: ({ children }: any) => <>{children}</>,
}));

let currentEditorState: {
  draft: any;
  published: any;
  draftRevisionId: string | null;
  publishedRevisionId: string | null;
  history: any[];
};

const mockRefetch = vi.fn();
const mockInvalidateEditorState = vi.fn();
const mockInvalidatePublished = vi.fn();
const mockCheckMutate = vi.fn();
const mockPublishMutate = vi.fn();
const mockRollbackMutate = vi.fn();
const mockSaveDraftMutate = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      homeLayout: {
        editorState: { invalidate: mockInvalidateEditorState },
        published: { invalidate: mockInvalidatePublished },
      },
    }),
    admin: {
      me: {
        useQuery: () => ({
          data: { role: "president" },
          isLoading: false,
        }),
      },
    },
    homeLayout: {
      editorState: {
        useQuery: () => ({
          data: currentEditorState,
          isLoading: false,
          refetch: mockRefetch,
        }),
      },
      saveDraft: {
        useMutation: () => ({
          mutateAsync: (...args: any[]) => mockSaveDraftMutate(...args),
        }),
      },
      check: {
        useMutation: () => ({
          mutateAsync: (...args: any[]) => mockCheckMutate(...args),
        }),
      },
      publish: {
        useMutation: () => ({
          mutateAsync: (...args: any[]) => mockPublishMutate(...args),
        }),
      },
      rollback: {
        useMutation: () => ({
          mutateAsync: (...args: any[]) => mockRollbackMutate(...args),
        }),
      },
    },
  },
}));

describe("AdminHomeEditor Publish & Rollback Integration", () => {
  beforeEach(() => {
    cleanup();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    window.confirm = vi.fn(() => true);
    vi.clearAllMocks();

    currentEditorState = {
      draft: DEFAULT_HOME_LAYOUT,
      published: null,
      draftRevisionId: "draft-rev-1",
      publishedRevisionId: null,
      history: [
        {
          id: "pub-rev-prev",
          createdBy: "tester",
          createdAt: new Date().toISOString(),
          kind: "publish",
          note: "prev",
        },
      ],
    };

    mockRefetch.mockImplementation(async () => ({ data: currentEditorState }));
    mockInvalidateEditorState.mockImplementation(async () => {
      await mockRefetch();
    });
    mockInvalidatePublished.mockResolvedValue(undefined);

    mockCheckMutate.mockResolvedValue({ issues: [] });
    mockSaveDraftMutate.mockResolvedValue({
      draftRevisionId: "draft-rev-saved",
      revisionId: "draft-rev-saved",
    });
    mockPublishMutate.mockResolvedValue({
      publishedRevisionId: "pub-rev-1",
    });
    mockRollbackMutate.mockResolvedValue({
      publishedRevisionId: "pub-rev-prev",
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  describe("1. expected 전달", () => {
    it("게시 2회 연속: 첫 publish 인자 expected=null, refetch 후 두 번째 publish 인자에 새 publishedRevisionId 가 들어감", async () => {
      const { getByText } = render(<AdminHomeEditorContent />);
      const publishBtn = getByText(HOME_EDITOR_TEXT.publishBtn);

      mockPublishMutate.mockImplementationOnce(async () => {
        currentEditorState = {
          ...currentEditorState,
          publishedRevisionId: "pub-rev-1",
        };
        return { publishedRevisionId: "pub-rev-1" };
      });

      fireEvent.click(publishBtn);

      await waitFor(() => {
        expect(mockPublishMutate).toHaveBeenCalledTimes(1);
      });

      expect(mockPublishMutate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          expectedPublishedRevisionId: null,
        })
      );

      mockPublishMutate.mockImplementationOnce(async () => {
        currentEditorState = {
          ...currentEditorState,
          publishedRevisionId: "pub-rev-2",
        };
        return { publishedRevisionId: "pub-rev-2" };
      });

      fireEvent.click(publishBtn);

      await waitFor(() => {
        expect(mockPublishMutate).toHaveBeenCalledTimes(2);
      });

      expect(mockPublishMutate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          expectedPublishedRevisionId: "pub-rev-1",
        })
      );
    });

    it("되돌리기 인자에 현재 게시 id 전달", async () => {
      currentEditorState.publishedRevisionId = "pub-rev-active";
      const { getByText } = render(<AdminHomeEditorContent />);

      const historyBtn = getByText(HOME_EDITOR_TEXT.historyBtn);
      fireEvent.click(historyBtn);

      const rollbackBtn = getByText(HOME_EDITOR_TEXT.rollbackBtn);
      fireEvent.click(rollbackBtn);

      await waitFor(() => {
        expect(mockRollbackMutate).toHaveBeenCalledTimes(1);
      });

      expect(mockRollbackMutate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          revisionId: "pub-rev-prev",
          expectedPublishedRevisionId: "pub-rev-active",
        })
      );
    });

    it("되돌리기 후 게시가 되돌리기 결과 id를 expectedPublishedRevisionId 로 씀", async () => {
      currentEditorState.publishedRevisionId = "pub-rev-old";
      const { getByText } = render(<AdminHomeEditorContent />);

      mockRollbackMutate.mockImplementationOnce(async () => {
        currentEditorState = {
          ...currentEditorState,
          publishedRevisionId: "pub-rev-rolled-back",
        };
        return { publishedRevisionId: "pub-rev-rolled-back" };
      });

      const historyBtn = getByText(HOME_EDITOR_TEXT.historyBtn);
      fireEvent.click(historyBtn);
      const rollbackBtn = getByText(HOME_EDITOR_TEXT.rollbackBtn);
      fireEvent.click(rollbackBtn);

      await waitFor(() => {
        expect(mockRollbackMutate).toHaveBeenCalledTimes(1);
      });

      const publishBtn = getByText(HOME_EDITOR_TEXT.publishBtn);
      fireEvent.click(publishBtn);

      await waitFor(() => {
        expect(mockPublishMutate).toHaveBeenCalledTimes(1);
      });

      expect(mockPublishMutate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          expectedPublishedRevisionId: "pub-rev-rolled-back",
        })
      );
    });
  });

  describe("2. flush", () => {
    it("편집 직후(디바운스 1초 전) 게시 → saveDraft 가 먼저 호출되고 그 결과 draft id 로 publish", async () => {
      const callOrder: string[] = [];
      mockSaveDraftMutate.mockImplementation(async () => {
        callOrder.push("saveDraft");
        return { draftRevisionId: "draft-flushed-123", revisionId: "draft-flushed-123" };
      });
      mockPublishMutate.mockImplementation(async () => {
        callOrder.push("publish");
        return { publishedRevisionId: "pub-123" };
      });

      const { getByText, getAllByLabelText } = render(<AdminHomeEditorContent />);

      // 섹션 정렬 드로어 열기
      const sortBtn = getByText(HOME_EDITOR_TEXT.sortDrawerBtn);
      fireEvent.click(sortBtn);

      // 섹션 숨기기 토글 (편집 유발)
      const hideBtns = getAllByLabelText(HOME_EDITOR_TEXT.hideSection);
      fireEvent.click(hideBtns[0]);

      // 디바운스 1초가 지나기 전에 바로 게시 클릭
      const publishBtn = getByText(HOME_EDITOR_TEXT.publishBtn);
      fireEvent.click(publishBtn);

      await waitFor(() => {
        expect(mockPublishMutate).toHaveBeenCalledTimes(1);
      });

      expect(callOrder).toEqual(["saveDraft", "publish"]);
      expect(mockPublishMutate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          draftRevisionId: "draft-flushed-123",
        })
      );
    });

    it("대기 중 저장이 없으면 saveDraft 추가 호출 0회", async () => {
      const { getByText } = render(<AdminHomeEditorContent />);
      const publishBtn = getByText(HOME_EDITOR_TEXT.publishBtn);

      fireEvent.click(publishBtn);

      await waitFor(() => {
        expect(mockPublishMutate).toHaveBeenCalledTimes(1);
      });

      expect(mockSaveDraftMutate).toHaveBeenCalledTimes(0);
    });

    it("타이머가 이미 실행돼 saveDraft 가 아직 끝나지 않은 상태에서 게시 → saveDraft 추가 호출 0회·그 응답 id 로 publish", async () => {
      vi.useFakeTimers();

      let resolveInFlight: any;
      const inFlightPromise = new Promise((resolve) => {
        resolveInFlight = resolve;
      });

      mockSaveDraftMutate.mockImplementationOnce(() => inFlightPromise);

      const { getByText, getAllByLabelText } = render(<AdminHomeEditorContent />);

      const sortBtn = getByText(HOME_EDITOR_TEXT.sortDrawerBtn);
      fireEvent.click(sortBtn);

      // 섹션 숨기기 클릭으로 편집 예약
      const hideBtns = getAllByLabelText(HOME_EDITOR_TEXT.hideSection);
      fireEvent.click(hideBtns[0]);

      // 타이머를 1초 진행시켜 saveDraft 실행 유발
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      expect(mockSaveDraftMutate).toHaveBeenCalledTimes(1);

      // saveDraft가 진행 중인 동안 게시 클릭
      const publishBtn = getByText(HOME_EDITOR_TEXT.publishBtn);
      fireEvent.click(publishBtn);

      // saveDraft 아직 추가 호출 0회
      expect(mockSaveDraftMutate).toHaveBeenCalledTimes(1);

      // inFlight save 완료
      await act(async () => {
        resolveInFlight({ draftRevisionId: "draft-inflight-456", revisionId: "draft-inflight-456" });
        await inFlightPromise;
      });

      expect(mockPublishMutate).toHaveBeenCalledTimes(1);
      expect(mockSaveDraftMutate).toHaveBeenCalledTimes(1);
      expect(mockPublishMutate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          draftRevisionId: "draft-inflight-456",
        })
      );

      vi.useRealTimers();
    });

    it("flush 저장이 CONFLICT 로 reject → publish 0회·충돌 상태 표시", async () => {
      mockSaveDraftMutate.mockRejectedValueOnce({
        data: { code: "CONFLICT" },
        message: "DRAFT_CONFLICT",
      });

      const { getByText, getAllByLabelText, findByText } = render(<AdminHomeEditorContent />);

      const sortBtn = getByText(HOME_EDITOR_TEXT.sortDrawerBtn);
      fireEvent.click(sortBtn);

      const hideBtns = getAllByLabelText(HOME_EDITOR_TEXT.hideSection);
      fireEvent.click(hideBtns[0]);

      const publishBtn = getByText(HOME_EDITOR_TEXT.publishBtn);
      fireEvent.click(publishBtn);

      await waitFor(() => {
        expect(mockSaveDraftMutate).toHaveBeenCalledTimes(1);
      });

      expect(mockPublishMutate).toHaveBeenCalledTimes(0);
      expect(await findByText(HOME_EDITOR_TEXT.conflictBanner)).toBeDefined();
    });

    it("경고 무시 게시(handlePublish(true))도 flush 를 거침", async () => {
      mockCheckMutate.mockResolvedValueOnce({
        issues: [{ sectionId: "review", code: "TEST_WARN", message: "경고 이슈" }],
      });
      mockSaveDraftMutate.mockResolvedValueOnce({
        draftRevisionId: "draft-warn-789",
        revisionId: "draft-warn-789",
      });

      window.confirm = vi.fn().mockReturnValueOnce(false);

      const { getByText, getAllByLabelText } = render(<AdminHomeEditorContent />);

      const sortBtn = getByText(HOME_EDITOR_TEXT.sortDrawerBtn);
      fireEvent.click(sortBtn);

      const hideBtns = getAllByLabelText(HOME_EDITOR_TEXT.hideSection);
      fireEvent.click(hideBtns[0]);

      const publishBtn = getByText(HOME_EDITOR_TEXT.publishBtn);
      fireEvent.click(publishBtn);

      // IssuesPanel에서 경고 무시 게시 클릭
      await waitFor(() => {
        expect(getByText(HOME_EDITOR_TEXT.publishAnywayBtn)).toBeDefined();
      });

      const anywayBtn = getByText(HOME_EDITOR_TEXT.publishAnywayBtn);
      fireEvent.click(anywayBtn);

      await waitFor(() => {
        expect(mockPublishMutate).toHaveBeenCalledTimes(1);
      });

      expect(mockSaveDraftMutate).toHaveBeenCalledTimes(1);
      expect(mockPublishMutate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          draftRevisionId: "draft-warn-789",
          ignoreIssues: true,
        })
      );
    });
  });

  describe("3. 충돌·점검 실패 표시", () => {
    it("publish 가 CONFLICT 로 reject → publishConflict 토스트 노출, PUBLISH_CONFLICT 문자열 노출 0, editorState invalidate 호출", async () => {
      mockPublishMutate.mockRejectedValueOnce({
        data: { code: "CONFLICT" },
        message: "PUBLISH_CONFLICT",
      });

      const { getByText } = render(<AdminHomeEditorContent />);
      const publishBtn = getByText(HOME_EDITOR_TEXT.publishBtn);

      fireEvent.click(publishBtn);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalled();
      });

      expect(toast.error).toHaveBeenCalledWith(HOME_EDITOR_TEXT.publishConflict);
      expect(toast.error).not.toHaveBeenCalledWith(expect.stringContaining("PUBLISH_CONFLICT"));
      expect(mockInvalidateEditorState).toHaveBeenCalled();
    });

    it("rollback 이 CONFLICT 로 reject → publishConflict 토스트 노출, PUBLISH_CONFLICT 문자열 노출 0, editorState invalidate 호출", async () => {
      mockRollbackMutate.mockRejectedValueOnce({
        data: { code: "CONFLICT" },
        message: "PUBLISH_CONFLICT",
      });

      const { getByText } = render(<AdminHomeEditorContent />);
      const historyBtn = getByText(HOME_EDITOR_TEXT.historyBtn);
      fireEvent.click(historyBtn);

      const rollbackBtn = getByText(HOME_EDITOR_TEXT.rollbackBtn);
      fireEvent.click(rollbackBtn);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalled();
      });

      expect(toast.error).toHaveBeenCalledWith(HOME_EDITOR_TEXT.publishConflict);
      expect(toast.error).not.toHaveBeenCalledWith(expect.stringContaining("PUBLISH_CONFLICT"));
      expect(mockInvalidateEditorState).toHaveBeenCalled();
    });

    it("일반 오류 시 게시는 publishFailed, 되돌리기는 rollbackFailed 토스트 노출", async () => {
      mockPublishMutate.mockRejectedValueOnce(new Error("Network Error"));

      const { getByText } = render(<AdminHomeEditorContent />);
      const publishBtn = getByText(HOME_EDITOR_TEXT.publishBtn);
      fireEvent.click(publishBtn);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(HOME_EDITOR_TEXT.publishFailed);
      });

      mockRollbackMutate.mockRejectedValueOnce(new Error("Network Error"));
      const historyBtn = getByText(HOME_EDITOR_TEXT.historyBtn);
      fireEvent.click(historyBtn);
      const rollbackBtn = getByText(HOME_EDITOR_TEXT.rollbackBtn);
      fireEvent.click(rollbackBtn);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(HOME_EDITOR_TEXT.rollbackFailed);
      });
    });

    it("점검 mutation reject → checkFailed 문구 표시·'문제가 없습니다' 문구 없음·다시 점검 버튼 클릭 시 재호출", async () => {
      mockCheckMutate.mockRejectedValueOnce(new Error("Check Error"));

      const { getByText, queryByText } = render(<AdminHomeEditorContent />);
      const checkBtn = getByText(HOME_EDITOR_TEXT.checkBtn);

      fireEvent.click(checkBtn);

      await waitFor(() => {
        expect(getByText(HOME_EDITOR_TEXT.checkFailed)).toBeDefined();
      });

      expect(queryByText(HOME_EDITOR_TEXT.issuesEmpty)).toBeNull();

      // 다시 점검 클릭
      mockCheckMutate.mockResolvedValueOnce({ issues: [] });
      const retryBtn = getByText("다시 점검");
      fireEvent.click(retryBtn);

      await waitFor(() => {
        expect(mockCheckMutate).toHaveBeenCalledTimes(2);
      });
    });
  });
});
