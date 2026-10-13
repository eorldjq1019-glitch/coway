// 상태 필터(status)와 함께 출처를 조건에 넣으면 복합 색인이 추가로 필요하므로 상태 필터가 없을 때만 색인 조건 적용
export function applyPartnerSourceQuery(q: FirebaseFirestore.Query, input: any): FirebaseFirestore.Query {
  if (input?.source === "partner" && !input?.status) {
    return q.where("source", "in", ["partner", "partner_application"]);
  }
  return q;
}
