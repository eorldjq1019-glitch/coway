import { useState } from "react";
import { Link2, Plus } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

export function CampaignCreateSection() {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [headline, setHeadline] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [spend, setSpend] = useState(0);

  const utils = trpc.useUtils();

  const save = trpc.partnerAdmin.upsertCampaign.useMutation({
    onSuccess: () => {
      utils.partnerAdmin.campaigns.invalidate();
      utils.partnerAdmin.advancedAnalytics.invalidate();
      setName("");
      setSlug("");
      setHeadline("");
      setReferralCode("");
      setUtmCampaign("");
      setSpend(0);
      toast.success("캠페인을 생성했습니다.");
    },
    onError: (error) => toast.error(error.message),
  });

  const handleCreate = () => {
    if (!name.trim() || !slug.trim() || !headline.trim()) return;
    save.mutate({
      name: name.trim(),
      slug: slug.trim().toLowerCase(),
      headline: headline.trim(),
      referralCode: referralCode.trim() || undefined,
      utmCampaign: utmCampaign.trim() || undefined,
      spendKrw: spend,
      enabled: true,
    });
  };

  return (
    <section className="admin-section content-create">
      <div className="ops-section-heading">
        <Plus size={17} />
        <div>
          <h2>맞춤 랜딩 캠페인</h2>
          <p>발급된 경로를 파트너별로 공유할 수 있습니다.</p>
        </div>
      </div>
      <label>
        캠페인명
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="예: 봄맞이 파트너 모집"
        />
      </label>
      <label>
        경로 slug
        <input
          value={slug}
          onChange={(event) => setSlug(event.target.value.toLowerCase())}
          placeholder="spring-partner"
        />
      </label>
      <label>
        헤드라인
        <input
          value={headline}
          onChange={(event) => setHeadline(event.target.value)}
          placeholder="랜딩 헤드라인 문구"
        />
      </label>
      <label>
        추천 코드
        <input
          value={referralCode}
          onChange={(event) => setReferralCode(event.target.value.toUpperCase())}
          placeholder="예: COWAY2026"
        />
      </label>
      <label>
        UTM 캠페인
        <input
          value={utmCampaign}
          onChange={(event) => setUtmCampaign(event.target.value)}
          placeholder="utm_campaign 값"
        />
      </label>
      <label>
        광고비 (원)
        <input
          type="number"
          value={spend}
          onChange={(event) => setSpend(Number(event.target.value))}
          min="0"
        />
      </label>
      <button
        type="button"
        disabled={!name.trim() || !slug.trim() || !headline.trim() || save.isPending}
        onClick={handleCreate}
      >
        <Link2 size={15} /> {save.isPending ? "생성 중" : "캠페인 만들기"}
      </button>
    </section>
  );
}
