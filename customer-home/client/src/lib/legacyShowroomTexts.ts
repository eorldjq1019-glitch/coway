export const LEGACY_SHOWROOM_TEXTS = {
  foldTitle: "옛 3D 쇼룸 설정 (지금 고객 사이트엔 안 쓰여요)",
  scheduledSceneNotice: (sceneId: string) => `옛 쇼룸 장면 [${sceneId}] 예약(고객 사이트엔 영향 없음)`,
  catalogScheduleNotice: "제품 카탈로그 자동 배포 예약",
  catalogScheduleDesc: "지정된 시간에 맞춰 제품 카탈로그가 자동 게시됩니다.",
  sceneTabLabel: "옛 쇼룸 · 씬 이미지",
  sceneMatrixTitle: "옛 쇼룸 3종 씬 이미지 매트릭스",
  aiStudioTitle: "AI 이미지 스튜디오",
  tagManagerDesc: "제품 카탈로그 분류와 고객 스토어 필터에 쓰는 태그",
  placementHint: "제품이 놓이는 자리는 옛 쇼룸 기준입니다. 여기서 좌표를 숫자로 입력하지 않습니다.",
  sceneFilterAll: "전체 공간",
  sceneOptionPrefix: "옛 쇼룸",
  sceneCategoryDeleteTitle: (label: string) => `"${label}" 옛 쇼룸 장면 분류를 삭제할까요?`,
  sceneCategoryDeleteDesc:
    "이 분류에 저장된 제품 배치가 있으면 삭제 대신 '비활성'으로 바뀝니다(고객 사이트엔 영향 없음). 배치가 없으면 완전히 지워집니다.",
} as const;
