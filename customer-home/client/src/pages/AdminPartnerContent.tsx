import { useState } from "react";
import { BookOpenCheck, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";
import "./AdminPartnerContent.css";

const types = [
  "education",
  "resource",
  "notice",
  "event",
  "region",
  "product",
  "comparison",
] as const;

const labels: Record<(typeof types)[number], string> = {
  education: "교육",
  resource: "자료",
  notice: "공지",
  event: "일정",
  region: "지역",
  product: "제품",
  comparison: "비교",
};

function ContentScreen() {
  const [type, setType] = useState<(typeof types)[number]>("education");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [url, setUrl] = useState("");
  const [region, setRegion] = useState("");

  const list = trpc.partnerAdmin.content.useQuery({ type });
  const utils = trpc.useUtils();

  const save = trpc.partnerAdmin.upsertContent.useMutation({
    onSuccess: () => {
      setTitle("");
      setSummary("");
      setUrl("");
      setRegion("");
      utils.partnerAdmin.content.invalidate({ type });
      toast.success("콘텐츠를 등록했습니다.");
    },
    onError: (error) => toast.error(error.message),
  });

  const handleSave = () => {
    if (!title.trim()) return;
    save.mutate({
      contentType: type,
      title: title.trim(),
      summary: summary.trim() || undefined,
      resourceUrl: url.trim() || undefined,
      region: region.trim() || undefined,
      published: true,
    });
  };

  return (
    <div className="partner-content-page">
      <div className="content-type-tabs">
        {types.map((item) => (
          <button
            type="button"
            className={type === item ? "active" : ""}
            onClick={() => setType(item)}
            key={item}
          >
            {labels[item]}
          </button>
        ))}
      </div>

      <div className="ops-two-columns">
        <section className="admin-section content-create">
          <div className="ops-section-heading">
            <Plus size={17} />
            <div>
              <h2>{labels[type]} 등록</h2>
              <p>공개 노출은 저장과 동시에 적용됩니다.</p>
            </div>
          </div>
          <label>
            제목
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="콘텐츠 제목"
            />
          </label>
          <label>
            요약
            <textarea
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              placeholder="사용자에게 보여 줄 짧은 설명"
            />
          </label>
          {["resource", "product", "comparison"].includes(type) ? (
            <label>
              연결 URL
              <input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://"
              />
            </label>
          ) : null}
          {type === "region" ? (
            <label>
              지역
              <input
                value={region}
                onChange={(event) => setRegion(event.target.value)}
                placeholder="예: 서울 강남"
              />
            </label>
          ) : null}
          <button
            type="button"
            disabled={!title.trim() || save.isPending}
            onClick={handleSave}
          >
            <Save size={15} /> {save.isPending ? "등록 중" : "공개 등록"}
          </button>
        </section>

        <section className="admin-section">
          <div className="ops-section-heading">
            <BookOpenCheck size={17} />
            <div>
              <h2>등록된 {labels[type]}</h2>
              <p>표시 순서는 등록 순서를 기준으로 합니다.</p>
            </div>
          </div>
          <div className="content-admin-list">
            {list.isLoading ? (
              <ExperienceState
                kind="loading"
                title="콘텐츠를 불러오고 있어요."
                description="등록된 공개 자료를 확인하는 중입니다."
                className="admin-state-inline"
              />
            ) : list.isError ? (
              <ExperienceState
                kind="error"
                title="콘텐츠를 불러오지 못했어요."
                description="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
                actionLabel="다시 시도"
                onAction={() => list.refetch()}
                className="admin-state-inline"
              />
            ) : list.data && list.data.length > 0 ? (
              list.data.map((item) => (
                <article key={item.id}>
                  <strong>{item.title}</strong>
                  <p>{item.summary || item.body || "요약 없음"}</p>
                  <small>
                    {item.published ? "공개 중" : "비공개"}
                    {item.region ? ` · ${item.region}` : ""}
                  </small>
                </article>
              ))
            ) : (
              <ExperienceState
                kind="empty"
                title={`등록된 ${labels[type]}가 없습니다.`}
                description="왼쪽 입력 폼에서 첫 번째 공개 콘텐츠를 등록해 보세요."
                className="admin-state-inline"
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function AdminPartnerContent() {
  return (
    <AdminShell eyebrow="PARTNERS CONTENT" title="파트너스 콘텐츠 스튜디오">
      <ContentScreen />
    </AdminShell>
  );
}
