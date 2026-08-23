import { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, ClipboardList, Clock3, MessageCircle, PackageCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useRoute } from "wouter";
import "./CustomerPortal.css";

const stageLabel: Record<string, string> = { new: "상담 접수", qualified: "상담 준비", consulting: "상담 진행", quote_sent: "견적 검토", installation_review: "설치 검토", won: "진행 확정", lost: "종료", on_hold: "보류" };

export default function CustomerPortal() {
  const [, params] = useRoute("/my-consultation/:token");
  const token = params?.token ?? "";
  const input = useMemo(() => ({ token }), [token]);
  const request = trpc.consultations.portal.get.useQuery(input, {
    enabled: Boolean(token),
    retry: false,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
  const productsQuery = trpc.products.published.useQuery(undefined, { staleTime: 30_000 });
  const [preferredAt, setPreferredAt] = useState("");
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const reschedule = trpc.consultations.portal.reschedule.useMutation({
    onSuccess: () => { setMessage("상담 희망 시간을 변경했습니다. 담당자가 확인 후 안내드립니다."); setErrorMessage(""); request.refetch(); },
    onError: (error) => { setErrorMessage(error.message || "일정 변경 요청에 실패했습니다. 잠시 후 다시 시도해 주세요."); setMessage(""); },
  });
  if (request.isLoading) return <main className="customer-portal"><div className="portal-card">고객 포털 정보를 불러오는 중입니다.</div></main>;
  if (request.error || !request.data) return <main className="customer-portal"><div className="portal-card portal-error"><strong>고객 포털 링크를 확인해 주세요.</strong><p>링크가 만료되었거나 올바르지 않습니다. 상담 신청 시 받은 안내 메시지의 링크를 이용해 주세요.</p></div></main>;
  const item = request.data;
  const selectedProducts = (productsQuery.data ?? []).filter((product) => item.planJson.productIds.includes(product.id));

  return <main className="customer-portal"><header className="portal-header"><span>우리집 RENTAL GUIDE</span><b>상담·설치 준비 현황</b></header><section className="portal-card"><div className="portal-welcome"><div><span>안녕하세요, {item.name}님</span><h1>선택하신 생활 플랜을<br />안전하게 이어갑니다.</h1></div><PackageCheck size={30} /></div><div className="portal-stage"><span>{stageLabel[item.leadStage] ?? "상담 접수"}</span><b>현재 상담 단계</b><i /></div><div className="portal-grid"><article><CalendarClock size={17} /><span>상담 희망 시간</span><b>{new Date(item.preferredAt).toLocaleString("ko-KR")}</b></article><article><ClipboardList size={17} /><span>선택 플랜</span><b>{item.planJson.productIds.length}개 제품 · 월 {item.planJson.monthlyTotal.toLocaleString("ko-KR")}원</b></article><article><MessageCircle size={17} /><span>선호 안내 채널</span><b>{item.preferredChannel === "kakao" ? "카카오 알림톡" : item.preferredChannel === "sms" ? "SMS" : item.preferredChannel === "email" ? "이메일" : "전화"}</b></article></div>{selectedProducts.length > 0 && (<div className="portal-product-list"><span className="portal-product-list-label">선택하신 제품</span><div className="portal-product-grid">{selectedProducts.map((product) => (<div key={product.id} className="portal-product-card"><img src={product.image} alt="" loading="lazy" /><span><small>{product.category}</small><b>{product.name}</b></span></div>))}</div></div>)}<div className="portal-reschedule"><div><Clock3 size={17} /><span><b>상담 시간을 변경하시나요?</b><small>선택한 시간은 담당자 확인 후 확정 안내를 드립니다.</small></span></div><input type="datetime-local" value={preferredAt} min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)} onChange={(event) => setPreferredAt(event.target.value)} aria-label="변경할 상담 희망 시간" /><Button disabled={!preferredAt || reschedule.isPending} onClick={() => reschedule.mutate({ token, preferredAt: new Date(preferredAt).toISOString() })}>변경 요청</Button></div>{message && <div className="portal-success"><CheckCircle2 size={15} /> {message}</div>}{errorMessage && <div className="portal-error-message"><X size={15} /> {errorMessage}</div>}</section><p className="portal-privacy">이 링크는 고객님의 상담 정보를 보호하기 위해 발급일로부터 30일 동안만 사용할 수 있습니다.</p></main>;
}

