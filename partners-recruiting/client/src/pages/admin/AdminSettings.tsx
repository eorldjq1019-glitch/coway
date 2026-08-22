import { useEffect, useState } from "react";
import { ExternalLink, Save, Settings2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";

function SettingsContent() {
  const settings = trpc.admin.settings.useQuery();
  const users = trpc.admin.users.useQuery();
  const utils = trpc.useUtils();

  const [kakaoChannelUrl, setKakaoChannelUrl] = useState("");
  const [messagingProvider, setMessagingProvider] = useState<
    "unconfigured" | "solapi" | "aligo" | "twilio" | "webhook"
  >("unconfigured");
  const [heroTopEarning, setHeroTopEarning] = useState("");
  const [heroAvgEarning, setHeroAvgEarning] = useState("");
  const [heroOfficeWorkerAvg, setHeroOfficeWorkerAvg] = useState("");

  useEffect(() => {
    if (settings.data) {
      setKakaoChannelUrl(settings.data.kakaoChannelUrl ?? "");
      setMessagingProvider(
        (settings.data.messagingProvider as typeof messagingProvider) ?? "unconfigured"
      );
      setHeroTopEarning(settings.data.heroTopEarning ?? "");
      setHeroAvgEarning(settings.data.heroAvgEarning ?? "");
      setHeroOfficeWorkerAvg(settings.data.heroOfficeWorkerAvg ?? "");
    }
  }, [settings.data]);

  const save = trpc.admin.updateSettings.useMutation({
    onSuccess: () => {
      utils.admin.settings.invalidate();
      utils.public.config.invalidate();
      toast.success("운영 설정을 저장했어요.");
    },
    onError: (error) => toast.error(error.message),
  });

  const setRole = trpc.admin.setUserRole.useMutation({
    onSuccess: () => {
      utils.admin.users.invalidate();
      toast.success("운영 역할을 변경했습니다.");
    },
    onError: (error) => toast.error(error.message),
  });

  const handleSave = () => {
    save.mutate({
      kakaoChannelUrl,
      messagingProvider,
      heroTopEarning,
      heroAvgEarning,
      heroOfficeWorkerAvg,
    });
  };

  const retryAll = () => {
    settings.refetch();
    users.refetch();
  };

  return (
    <div className="admin-screen">
      <div className="admin-heading">
        <div>
          <p>CHANNEL SETTINGS</p>
          <h1>운영 설정</h1>
          <span>공개 페이지 상담 채널과 운영 권한을 설정합니다.</span>
        </div>
        <Settings2 size={26} className="admin-heading-icon" />
      </div>

      {settings.isLoading && !settings.data ? (
        <ExperienceState
          kind="loading"
          title="운영 설정을 불러오고 있어요."
          description="상담 채널과 메시지 제공자 정보를 확인하는 중입니다."
          className="admin-state-card"
        />
      ) : settings.isError ? (
        <ExperienceState
          kind="error"
          title="운영 설정을 불러오지 못했어요."
          description="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
          actionLabel="다시 시도"
          onAction={retryAll}
          className="admin-state-card"
        />
      ) : (
        <>
          <section className="admin-section settings-section">
            <h2>상담 채널·메시지 제공자</h2>
            <p>채널 연결은 마지막 단계에서 활성화합니다. 그 전까지는 발송 큐가 준비 상태로 안전하게 유지됩니다.</p>
            <label>
              카카오 채널 URL
              <input
                value={kakaoChannelUrl}
                onChange={(event) => setKakaoChannelUrl(event.target.value)}
                placeholder="https://pf.kakao.com/..."
              />
            </label>
            <label>
              자동 발송 제공자
              <select
                value={messagingProvider}
                onChange={(event) =>
                  setMessagingProvider(event.target.value as typeof messagingProvider)
                }
              >
                <option value="unconfigured">연결 전 (발송 준비만)</option>
                <option value="solapi">Solapi</option>
                <option value="aligo">알리고</option>
                <option value="twilio">Twilio</option>
                <option value="webhook">자체 웹훅</option>
              </select>
            </label>
            <div className="settings-actions">
              <button
                type="button"
                onClick={handleSave}
                disabled={save.isPending}
              >
                <Save size={16} /> {save.isPending ? "저장 중" : "설정 저장"}
              </button>
              {kakaoChannelUrl && (
                <a href={kakaoChannelUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={15} /> 링크 확인
                </a>
              )}
            </div>
          </section>

          <section className="admin-section settings-section">
            <h2>히어로 수익 수치</h2>
            <p>홈페이지 상단 히어로 슬라이더에 노출되는 수익 통계 문구를 설정합니다.</p>
            <label>
              최고 수익 (예: 249,694)
              <input
                value={heroTopEarning}
                onChange={(event) => setHeroTopEarning(event.target.value)}
                placeholder="예: 249,694"
              />
            </label>
            <label>
              월 평균 수익 (예: 18,819)
              <input
                value={heroAvgEarning}
                onChange={(event) => setHeroAvgEarning(event.target.value)}
                placeholder="예: 18,819"
              />
            </label>
            <label>
              직장인 평균 (예: 95만원)
              <input
                value={heroOfficeWorkerAvg}
                onChange={(event) => setHeroOfficeWorkerAvg(event.target.value)}
                placeholder="예: 95만원"
              />
            </label>
            <div className="settings-actions">
              <button
                type="button"
                onClick={handleSave}
                disabled={save.isPending}
              >
                <Save size={16} /> {save.isPending ? "저장 중" : "설정 저장"}
              </button>
            </div>
          </section>

          <section className="admin-section role-section">
            <div className="ops-section-heading">
              <UsersRound size={17} />
              <div>
                <h2>운영 역할 권한</h2>
                <p>상담원은 리드와 메시지 큐, 팀장은 운영 현황, 관리자는 전체 설정과 콘텐츠를 관리합니다.</p>
              </div>
            </div>
            {users.isLoading ? (
              <ExperienceState
                kind="loading"
                title="운영 사용자 목록을 불러오고 있어요."
                description="역할을 적용할 계정을 확인하는 중입니다."
                className="admin-state-inline"
              />
            ) : users.isError ? (
              <ExperienceState
                kind="error"
                title="운영 사용자 목록을 불러오지 못했어요."
                description="잠시 후 다시 시도해 주세요."
                actionLabel="다시 시도"
                onAction={() => users.refetch()}
                className="admin-state-inline"
              />
            ) : users.data?.length ? (
              users.data.map((user) => (
                <article key={user.id}>
                  <div>
                    <strong>{user.name || "이름 없음"}</strong>
                    <span>{user.email || `사용자 ${user.id}`}</span>
                  </div>
                  <select
                    value={user.role}
                    onChange={(event) =>
                      setRole.mutate({
                        id: user.id,
                        role: event.target.value as "user" | "agent" | "manager" | "admin",
                      })
                    }
                    disabled={setRole.isPending}
                  >
                    <option value="user">일반 사용자</option>
                    <option value="agent">상담원</option>
                    <option value="manager">팀장</option>
                    <option value="admin">관리자</option>
                  </select>
                </article>
              ))
            ) : (
              <ExperienceState
                kind="empty"
                title="운영 사용자 정보가 없습니다."
                description="사용자가 로그인하면 이곳에서 운영 역할을 지정할 수 있습니다."
                className="admin-state-inline"
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function AdminSettings() {
  return (
    <AdminShell>
      <SettingsContent />
    </AdminShell>
  );
}
