# G12 레거시 3D 집투어 모델 아카이브 및 코빌웹(COBIL-web) 이관 가이드

> **아카이브 일자**: 2026-09-04 (커밋 `92d2766` 레퍼런스 이관)  
> **용도**: 코빌웹(COBIL-web) 차세대 인테리어 / 프롭테크 가상 쇼룸 솔루션 재사용 레퍼런스

---

## 1. 개요 및 배경 (G12 Legacy Context)
- 본 G12 아키텍처는 초기 코웨이 지점 시스템에서 아파트 평형별(59㎡, 84㎡, 114㎡ 등) 가상 주거 공간에 가전 제품을 배치하고 3D/도면 뷰어로 탐색하던 집투어 모델입니다.
- 코웨이 고객용 사이트는 모바일 375px 실사 검수 및 전환율 최적화를 위해 **1안 쇼룸(하이브리드 카탈로그 + 2.5D 공간 뷰어)**으로 통합 개편되었습니다.
- 본 G12 자산은 **코빌웹(COBIL-web)**의 부동산/인테리어 3D 공간 솔루션의 핵심 엔진으로 이관하여 활용합니다.

---

## 2. 핵심 좌표계 및 컴포넌트 구조

### ① 좌표 체계 (Coordinate System)
- **정규화 좌표 (Normalized Coordinates)**: 0.0 ~ 100.0% 기준 백분율 좌표계를 사용하며, `containRect` 유틸리티를 통해 컨테이너 왜곡 없이 16:10 비율 내에 핀을 투영합니다.
- **충돌 방지 (Pin Collisions)**: 다수의 가전/가구 핀이 겹칠 경우 `pinCollisions.ts`를 통해 가로/세로 오프셋을 자동 계산하여 라벨 겹침을 방지합니다.

### ② GLTF 3D 로더 연동 규격
```typescript
// Three.js / R3F 기반 GLTF 로더 예시 (코빌웹 이관 규격)
import { useGLTF } from "@react-three/drei";

export function HometourRoomModel({ modelUrl }: { modelUrl: string }) {
  const { scene } = useGLTF(modelUrl);
  return <primitive object={scene} scale={[1, 1, 1]} position={[0, 0, 0]} />;
}
```

### ③ 평형별 매핑 스키마 (Housing Type Schema)
- `apartment_59`: 20평형대 복도식/계단식 표준 평면
- `apartment_84`: 30평형대 4-Bay 판상형 표준 평면
- `villa_one_room`: 1인가구 원룸/오피스텔 평면

---

## 3. 코빌웹(COBIL-web) 이관 체크리스트
1. **번들 격리**: 코웨이 빌드(`customer-home`)에서는 `tsconfig.json`의 `legacy_reference` exclude를 통해 번들 크기 0KB 유지.
2. **코빌웹 프로젝트로 복사 시**:
   - Three.js / `@react-three/fiber` 및 `@react-three/drei` 의존성을 코빌웹에 설치.
   - `client/src/lib/containRect.ts` 및 `pinCollisions.ts`를 코빌웹 `@/lib/`로 함께 복사.
   - R2 버킷 `assets/models/g12/` 경로의 GLB 에셋을 코빌웹 에셋 파이프라인에 연결.
