import { Activity, CheckCircle2, Database, KeyRound, ShieldCheck, UploadCloud, UsersRound } from "lucide-react";
import AdminShell from "./AdminShell";
import "./AdminEnterpriseCenter.css";

const controls = [
  { icon: ShieldCheck, title: "권한·승인", value: "Firebase custom claim 기반", detail: "관리자 라우트는 서버 토큰 검증을 통과해야 접근할 수 있습니다." },
  { icon: Activity, title: "운영 상태", value: "정상", detail: "홈 투어·관리 API·예약 작업의 상태 리본을 확인합니다." },
  { icon: Database, title: "데이터 품질", value: "검증 규칙 활성", detail: "제품 ID·장면 ID·태그·게시 순서의 필수값을 기준으로 검사합니다." },
  { icon: UploadCloud, title: "대량 작업", value: "CSV/XLSX 지원", detail: "통계 Export와 카탈로그 작업은 원본 검증 후 반영합니다." },
];

export default function AdminEnterpriseCenter() {
  return <AdminShell eyebrow="GOVERNANCE" title="엔터프라이즈 센터"><main className="admin-enterprise-page"><header className="admin-enterprise-hero"><div><span className="admin-section-label">ENTERPRISE CONTROL PLANE</span><h1>운영 품질을 한 단계 더 높입니다</h1><p>권한, 상태, 데이터 품질, 접근성을 한 화면에서 점검하는 운영 기준점입니다.</p></div><KeyRound size={30} /></header><section className="admin-enterprise-grid">{controls.map(({ icon: Icon, title, value, detail }) => <article className="admin-enterprise-card" key={title}><Icon size={19} /><span className="admin-section-label">{title}</span><strong>{value}</strong><p>{detail}</p></article>)}</section><section className="admin-enterprise-panel"><div className="admin-enterprise-heading"><div><span className="admin-section-label">OPERATING CHECKLIST</span><h2>배포 전 운영 체크</h2></div><UsersRound size={20} /></div><div className="admin-enterprise-checks"><div><CheckCircle2 size={16} /><span>게시 승인·롤백 버전 확인</span><b>활성</b></div><div><CheckCircle2 size={16} /><span>감사 로그·예약 실행 추적</span><b>활성</b></div><div><CheckCircle2 size={16} /><span>이미지 원본·처리본 보존</span><b>활성</b></div><div><CheckCircle2 size={16} /><span>모바일·키보드 탐색 점검</span><b>활성</b></div></div></section><section className="admin-enterprise-panel"><div className="admin-enterprise-heading"><div><span className="admin-section-label">RECOVERY RUNBOOK</span><h2>복구 절차</h2></div></div><div className="admin-enterprise-runbook"><p><strong>1. 영향 범위 확인</strong><span>감사 로그와 게시 버전에서 대상 장면·제품·운영자를 확인합니다.</span></p><p><strong>2. 안전한 복구</strong><span>승인된 이전 버전을 선택하고 롤백 상태를 남긴 뒤 사용자 화면을 검증합니다.</span></p><p><strong>3. 사후 기록</strong><span>운영 메모와 감사 이벤트에 원인·조치·확인자를 기록합니다.</span></p></div></section></main></AdminShell>;
}
