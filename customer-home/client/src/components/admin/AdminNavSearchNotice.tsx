import { useI18n } from "@/lib/i18n/useI18n";

interface Props {
  /** 브라우저 자동완성이 이메일을 채워 넣은 상태인지 */
  hasEmail: boolean;
  onClear: () => void;
}

/**
 * 사이드바 검색 안내.
 * 브라우저가 검색창에 계정 이메일을 자동 입력하면 필터가 전체 메뉴를 지워
 * 아무것도 누를 수 없게 되던 문제가 있었다. 그때 이 안내를 띄운다.
 */
export function AdminNavSearchNotice({ hasEmail, onClear }: Props) {
  const { t } = useI18n();
  // 문구는 8개 로케일 사전에만 둔다(관리자 TSX 한글 래칫 대상).
  const message = t(hasEmail ? "admin.nav.search.autofillNotice" : "admin.nav.search.emptyNotice");

  return (
    <div className="admin-search-notice" style={{ padding: "14px 6px", textAlign: "center" }}>
      <p style={{ margin: "0 0 8px", fontSize: "11px", color: "var(--admin-text-muted, #5b6b60)", lineHeight: 1.4 }}>
        {message}
      </p>
      <button
        type="button"
        onClick={onClear}
        style={{
          padding: "4px 10px",
          fontSize: "11px",
          background: "var(--admin-accent-glow, rgba(17, 17, 17, 0.12))",
          border: "1px solid var(--admin-card-border, #e5e5e5)",
          borderRadius: "4px",
          color: "var(--admin-accent-text)",
          cursor: "pointer",
        }}
      >
        {t("admin.nav.search.clear")}
      </button>
    </div>
  );
}
