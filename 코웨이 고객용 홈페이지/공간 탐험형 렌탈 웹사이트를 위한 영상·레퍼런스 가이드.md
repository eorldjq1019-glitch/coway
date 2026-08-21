# 공간 탐험형 렌탈 웹사이트를 위한 영상·레퍼런스 가이드

## 결론

현재 제작 중인 웹사이트에는 **영상이 필수는 아닙니다.** 외관 → 현관 → 진입 → 거실 → 큰방·욕실의 공간 이미지를 부드럽게 전환하고, 거실의 가전 핫스팟과 선택 패널을 결합하면 충분히 ‘집 안을 걷는’ 경험을 만들 수 있습니다.

다만 아래와 같은 목표가 있다면 **짧은 공간 이동 영상**이 유용합니다.

| 원하는 표현 | 제공하면 좋은 자료 | 권장 분량 |
|---|---|---:|
| 실제 집을 걸어 들어가는 느낌 | 외관에서 현관·거실까지의 연속 이동 영상 | 장면당 4~6초 |
| 내 집 또는 모델하우스와 동일한 분위기 | 해당 공간의 사진 또는 영상 | 공간당 사진 1~3장 또는 영상 1개 |
| 영상 생성 도구로 만든 일관된 이동감 | 아래의 장면별 생성 프롬프트 | 장면당 4~6초 |
| 제품 위치를 정확히 표시 | 가전 위치가 보이는 넓은 공간 사진 | 제품별 1장 이상 |

## 가장 권장하는 구성

각 영상은 **가로형 16:9, 1920×1080 이상, 4~6초, 무음**으로 준비해 주세요. 세로 영상보다 데스크톱 웹의 넓은 공간 프레임에 자연스럽고, 무음이어야 웹사이트의 배경음·효과음 정책을 유연하게 결정할 수 있습니다.

| 순서 | 파일 이름 예시 | 카메라 움직임 | 화면에서 하는 역할 |
|---:|---|---|---|
| 1 | `01-exterior-to-door.mp4` | 외관에서 현관문을 향해 천천히 전진 | 첫 화면, ‘집으로 들어가기’ |
| 2 | `02-door-to-entry.mp4` | 현관문을 통과해 신발장과 내문 쪽으로 전진 | 두 번째 화면, ‘현관’ |
| 3 | `03-entry-to-living.mp4` | 복도를 지나 거실로 시선이 열리도록 전진 | 세 번째 화면, ‘진입’ |
| 4 | `04-living-hold.mp4` | 거실 중앙에서 아주 미세하게 앞으로 이동하거나 정지 | 핫스팟으로 가전을 탐색하는 핵심 화면 |
| 5 | `05-living-to-bedroom.mp4` | 거실에서 왼쪽 방으로 부드럽게 패닝·이동 | 큰방으로 가는 왼쪽 이동 |
| 6 | `06-living-to-bathroom.mp4` | 거실에서 오른쪽 욕실 방향으로 부드럽게 패닝·이동 | 욕실로 가는 오른쪽 이동 |

## 촬영할 때 지켜 주세요

영상은 한 사람이 스마트폰 짐벌이나 카메라로 **눈높이(약 145~160cm)**에서 촬영하면 충분합니다. 카메라는 빠르게 흔들거나 급하게 회전하지 말고, 한 장면에 하나의 방향으로 일정하게 이동해야 합니다. 첫 장면의 끝과 다음 장면의 시작은 같은 문·복도·벽면을 공유해야 자연스럽게 이어 붙일 수 있습니다.

가전제품에는 가급적 강한 반사광, 사람의 얼굴, 화면이 켜진 TV, 개인정보가 보이는 문서나 사진을 넣지 말아 주세요. 거실 영상은 특히 **정수기, 에어컨, 공기청정기 주변에 빈 벽 또는 바닥 여백**이 남도록 촬영하면 클릭 핫스팟을 정확하고 아름답게 배치할 수 있습니다.

> 핸드헬드 영상도 사용할 수 있지만, 흔들림이 큰 영상은 프레임 단위 전환과 조합할 때 어색해질 수 있습니다. 가능하면 짐벌 또는 스마트폰의 안정화 기능을 사용해 주세요.

## AI 영상 생성용 공통 지시문

아래 프롬프트는 영어로 그대로 입력하는 것을 권장합니다. 모든 영상은 동일하게 **16:9 landscape, 6 seconds, 1080p, no audio**로 생성해 주세요. 각 장면의 색감이 달라지지 않도록 공통 지시문은 유지하고, 장면별 본문만 바꿔 주세요.

```text
High-end Korean home lifestyle editorial, photorealistic architectural cinematography.
The home uses a cohesive palette of warm ivory walls, natural oak wood, oatmeal textile, muted pine green plants, and small terracotta accents.
Soft late-morning daylight, calm and quietly premium. No people, no pets, no logos, no readable text, no watermarks.
Camera motion must be slow, stable, physically plausible and continuous, with no fast cuts, no sudden zooms, no warping, and no dramatic lens distortion.
```

## 장면별 생성 프롬프트

### 1. 외관에서 현관으로

```text
First-person architectural walk-through shot. Start on a quiet path leading to a contemporary Korean single-family home with warm cream stucco, natural oak details, planted grasses and softly glowing floor-to-ceiling windows. The camera moves slowly and smoothly forward along the stepping stones toward the open oak front door. End with the open door filling the center of the frame and a warm glimpse of the entryway visible beyond it. Maintain perfectly stable walking motion with subtle natural parallax only. Do not show people.

High-end Korean home lifestyle editorial, photorealistic architectural cinematography.
The home uses a cohesive palette of warm ivory walls, natural oak wood, oatmeal textile, muted pine green plants, and small terracotta accents.
Soft late-morning daylight, calm and quietly premium. No people, no pets, no logos, no readable text, no watermarks.
Camera motion must be slow, stable, physically plausible and continuous, with no fast cuts, no sudden zooms, no warping, and no dramatic lens distortion.
```

### 2. 현관을 지나 실내로

```text
First-person architectural walk-through shot from just outside an open oak front door. The camera crosses the threshold slowly into a bright and elegant Korean apartment entryway. Show pale limestone floor tiles, a slim oak shoe cabinet, a simple ceramic vase, a linen runner, and a soft rectangle of sunlight on the floor. The camera continues forward toward a partially open inner door; beyond it, a sunlit living room is visible. End just before passing through the inner door. Keep every line of the architecture straight and stable. Do not show people.

High-end Korean home lifestyle editorial, photorealistic architectural cinematography.
The home uses a cohesive palette of warm ivory walls, natural oak wood, oatmeal textile, muted pine green plants, and small terracotta accents.
Soft late-morning daylight, calm and quietly premium. No people, no pets, no logos, no readable text, no watermarks.
Camera motion must be slow, stable, physically plausible and continuous, with no fast cuts, no sudden zooms, no warping, and no dramatic lens distortion.
```

### 3. 복도에서 거실로

```text
First-person architectural walk-through shot starting in a calm apartment corridor at a partially open oak interior door. The camera smoothly moves forward through the doorway and reveals a spacious contemporary living room. A large ivory sofa is visible on the left, floor-to-ceiling sheer curtains glow with daylight ahead, and a warm oak floor leads naturally into the space. The movement should feel like entering a real home: slow, confident and stable. Finish on a wide composition that leaves the right wall and center-right sideboard area clearly visible for future interactive product markers. Do not show people.

High-end Korean home lifestyle editorial, photorealistic architectural cinematography.
The home uses a cohesive palette of warm ivory walls, natural oak wood, oatmeal textile, muted pine green plants, and small terracotta accents.
Soft late-morning daylight, calm and quietly premium. No people, no pets, no logos, no readable text, no watermarks.
Camera motion must be slow, stable, physically plausible and continuous, with no fast cuts, no sudden zooms, no warping, and no dramatic lens distortion.
```

### 4. 거실 탐색용 고정 장면

```text
Wide, stable architectural interior shot of a refined Korean living room, designed for interactive product discovery. A large ivory sofa sits on the left, a textured oatmeal rug and rounded oak coffee table are in the center, and floor-to-ceiling sheer curtains glow with soft daylight. A tall clean white air conditioner is clearly visible on the far right wall. A slim white water purifier stands clearly beside a low oak sideboard at center-right. A compact white air purifier sits near the sofa. The camera is nearly static with only an extremely slow 3 percent forward drift, leaving clear uncluttered space around each appliance. Do not obstruct the appliances; no people.

High-end Korean home lifestyle editorial, photorealistic architectural cinematography.
The home uses a cohesive palette of warm ivory walls, natural oak wood, oatmeal textile, muted pine green plants, and small terracotta accents.
Soft late-morning daylight, calm and quietly premium. No people, no pets, no logos, no readable text, no watermarks.
Camera motion must be slow, stable, physically plausible and continuous, with no fast cuts, no sudden zooms, no warping, and no dramatic lens distortion.
```

### 5. 거실에서 큰방으로 이동

```text
First-person architectural walk-through shot beginning from the center of a bright contemporary Korean living room. The camera makes a slow, smooth leftward turn and then moves forward through a wide doorway into a tranquil master bedroom. Keep the turning motion restrained and physically realistic. In the bedroom, reveal a low platform bed with ivory linen on the left, an oak nightstand, full-height curtains with gentle daylight, and a subtle white clothes-care appliance near an oak wardrobe on the right. End with a calm, wide view of the bedroom. Do not show people.

High-end Korean home lifestyle editorial, photorealistic architectural cinematography.
The home uses a cohesive palette of warm ivory walls, natural oak wood, oatmeal textile, muted pine green plants, and small terracotta accents.
Soft late-morning daylight, calm and quietly premium. No people, no pets, no logos, no readable text, no watermarks.
Camera motion must be slow, stable, physically plausible and continuous, with no fast cuts, no sudden zooms, no warping, and no dramatic lens distortion.
```

### 6. 거실에서 욕실로 이동

```text
First-person architectural walk-through shot beginning from the same bright contemporary Korean living room. The camera makes a slow, smooth rightward turn and moves forward through a clean interior doorway into a serene modern bathroom. Reveal warm ivory microcement walls, pale stone floor, oak vanity, a broad illuminated mirror, clear glass shower partition and soft indirect lighting. The bathroom should feel quiet, spacious and premium, matching the exact material palette of the living room. End on a stable wide composition with the vanity and shower visible. Do not show people.

High-end Korean home lifestyle editorial, photorealistic architectural cinematography.
The home uses a cohesive palette of warm ivory walls, natural oak wood, oatmeal textile, muted pine green plants, and small terracotta accents.
Soft late-morning daylight, calm and quietly premium. No people, no pets, no logos, no readable text, no watermarks.
Camera motion must be slow, stable, physically plausible and continuous, with no fast cuts, no sudden zooms, no warping, and no dramatic lens distortion.
```

## 제출 방법

직접 촬영한 파일이 있다면 `MP4` 형식으로 올려 주세요. 파일 이름은 위 표의 번호 규칙을 쓰면 구분하기 쉽습니다. 집의 실제 사진을 제공하는 경우에는, 외관·현관·거실·큰방·욕실을 각각 한 장 이상 올려 주세요. 사진을 받으면 해당 분위기와 구조를 기준으로 웹사이트 장면과 전환 방향을 맞출 수 있습니다.

영상이나 사진이 없어도 지금 설계한 고품질 공간 이미지와 인터랙션만으로 구현을 계속 진행할 수 있습니다.
