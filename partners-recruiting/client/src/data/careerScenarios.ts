const activityScenarios = [
  {
    cls: "card-a",
    pre: "평소 제품을 추천하는 일이 많다면",
    title: "필요한 정보를 더 쉽게 전달할 수 있어요.",
    story: "관심 있는 지인에게 제품 정보를 공유하고, 궁금한 내용은 상담 전담자와 함께 확인할 수 있습니다.",
    tag: "제품 정보 공유",
    image: "/manus-storage/coway-merit-income_db7096b6.jpg",
    alt: "제품 정보를 공유하며 소통하는 모습",
  },
  {
    cls: "card-b",
    pre: "나만의 시간에 가볍게 시작하고 싶다면",
    title: "활동 도구를 순서대로 준비해 보세요.",
    story: "전용 도구로 활동 방식과 기본 절차를 차근차근 익힐 수 있습니다.",
    tag: "활동 도구",
    image: "/manus-storage/coway-merit-flexible-time_10ecbb24.jpg",
    alt: "원하는 시간에 자유롭게 활동하는 모습",
  },
  {
    cls: "card-c",
    pre: "상담 과정이 낯설게 느껴진다면",
    title: "운영팀의 안내에 따라 한 단계씩 진행해요.",
    story: "상담 신청부터 다음 준비 단계까지 현재 상태와 필요한 행동을 신청 현황 화면에서 확인할 수 있습니다.",
    tag: "상태 확인·후속 안내",
    image: "/manus-storage/coway-merit-support_1adb263d.jpg",
    alt: "전담 매니저의 후속 지원을 받는 모습",
  },
];

export function resolveCareerScenarios(data: Array<{ pretext: string; title: string; story: string; tag: string; imageUrl: string; alt: string }> | undefined) {
  if (!data || data.length === 0) return activityScenarios;
  const classes = ["card-a", "card-b", "card-c"];
  return data.map((item, index) => ({
    cls: classes[index % 3] ?? "card-a",
    pre: item.pretext,
    title: item.title,
    story: item.story,
    tag: item.tag,
    image: item.imageUrl,
    alt: item.alt,
  }));
}

export type CareerScenario = ReturnType<typeof resolveCareerScenarios>[number];
