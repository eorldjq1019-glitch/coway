# 우리집 렌탈 가이드 이미지 제작 프롬프트

## 문서 목적

이 문서는 `rental-home-experience`에 사용된 장면 배경과 Coway 제품 이미지의 제작 방향을 다시 재현하기 위한 작업 문서입니다. 현재 프로젝트의 이미지 파일명과 화면 배치 기준을 바탕으로 작성한 **재현용 프롬프트 사양**입니다. 이전 생성 세션에서 사용한 원문 프롬프트 로그를 별도로 보관하고 있지 않으므로, 아래 내용은 결과물의 시각적 방향과 합성 규칙을 최대한 동일하게 재현하기 위한 상세 프롬프트입니다.

> 핵심 방향: 따뜻한 자연광의 한국형 프리미엄 주거 공간, 오트밀 페이퍼와 잉크 브라운 타이포그래피, 절제된 코웨이 오렌지 포인트, 제품이 배경 위에 떠 있는 것이 아니라 공간의 일부처럼 보이는 현실적인 설치감.

## 1. 전체 브랜드·아트 디렉션

### 공통 스타일 프롬프트

```text
premium Korean residential rental guide, editorial living magazine photography, quiet architectural storytelling, warm natural daylight, soft oatmeal and ivory color palette, restrained Coway orange accent, contemporary warm minimal interior, light oak wood, limestone, linen, natural plants, realistic material textures, calm premium lifestyle, generous negative space for Korean typography, cinematic but not overly dramatic, wide composition, eye-level interior photography, subtle depth, realistic shadows, physically plausible reflections, refined Korean home atmosphere, high-end commercial campaign photography, no visible brand logo unless explicitly requested, no people, clean composition, photographic realism
```

### 공통 네거티브 프롬프트

```text
cartoon, illustration, 3d render, game asset, low resolution, blurry, noisy, oversaturated, neon lighting, cold blue cast, harsh HDR, excessive vignette, extreme wide angle distortion, fisheye lens, tilted architecture, warped walls, duplicated furniture, floating objects, impossible perspective, deformed appliances, extra doors, extra windows, random text, unreadable letters, fake logo, watermark, people, hands, faces, clutter, showroom display, shopping mall, empty sterile white room, product cutout pasted onto the scene, hard black outline around appliance, artificial glow around product, incorrect reflection, impossible contact shadow
```

### 공통 생성 조건

| 항목 | 권장값 |
|---|---|
| 화면비 | 데스크톱 배경은 16:9 또는 1.78:1, 모바일 크롭을 고려한 중앙 안전 영역 확보 |
| 카메라 | 24–35mm 상당의 자연스러운 광각, 수평선과 수직선 유지 |
| 조명 | 창에서 들어오는 부드러운 오전 또는 늦은 오후 자연광, 과도한 대비 금지 |
| 색 | warm oatmeal, ivory, light oak, muted terracotta, Coway orange는 작은 포인트만 사용 |
| 구도 | 왼쪽 또는 중앙에 설명 문구를 놓을 수 있는 여백, 제품 설치 위치는 화면 가장자리와 겹치지 않게 구성 |
| 품질 | photorealistic, realistic contact shadows, physically correct scale, clean high-resolution commercial photography |

## 2. 장면별 배경 프롬프트

### 2.1 외관 — `rental-exterior_bb502fb8.jpg`

```text
A premium Korean suburban rental home exterior at golden hour, viewed from the front garden at eye level. A calm single-family home with warm ivory stucco walls, a natural medium-oak front door on the right, a low terracotta tiled roof, tall narrow windows reflecting a softly wooded landscape, a small covered entry porch, warm wall light near the door, layered ornamental grasses and native garden plants in the foreground, a stone path leading toward the entrance. Leave a large uncluttered sky and garden area on the left for editorial Korean headline typography. Warm late-afternoon sunlight, soft long shadows, understated luxury, realistic architecture, quiet welcoming mood, editorial Korean living magazine photography, no people, no signage, no visible text.
```

**합성·후처리 지시:** 문과 현관 계단은 화면 오른쪽에 유지합니다. 왼쪽에는 제품을 배치하지 않습니다. 하늘과 정원은 텍스트가 들어가도 읽히는 저복잡도 영역으로 유지하고, 전체 이미지에 강한 검정 오버레이를 씌우지 않습니다. 밝기만 왼쪽 35% 영역에서 약하게 낮추며, 따뜻한 종이색 주석 표면을 별도 UI로 올립니다.

### 2.2 현관 — `rental-entry_407351a2.jpg`

```text
A refined Korean apartment entrance viewed from just inside the front door, looking toward a bright transition into the home. Warm oak entry door and trim, pale limestone or microcement floor, narrow built-in shoe storage, soft linen or textured wall, a small natural plant, indirect warm ceiling light, a glimpse of the living area beyond the threshold, realistic depth and perspective. Compose the corridor vertically so that the upper and lower areas remain clear for a guided room-transition interface. Warm neutral palette, quiet premium residential editorial photography, realistic materials, no people, no text, no signage.
```

**합성·후처리 지시:** 현관은 ‘다음 공간으로 들어가는 문턱’이라는 인상이 중요합니다. 복도 중앙을 비워 두고, 제품을 새로 합성하지 않습니다. 바닥과 문턱의 원근을 보존하며, 이미지 위에 제품을 직접 덮지 않고 화면 가장자리 내비게이션만 얹습니다.

### 2.3 확장 거실 — `coway-living-expanded_24f70988.jpg`

```text
A spacious premium Korean living room in a warm contemporary home, photographed from a natural eye-level position. Large soft gray-beige sofa on the left, low round light-oak coffee table in the foreground, woven neutral rug, a sculptural gray reclining massage chair near the center, a compact air purifier positioned naturally to the left of the chair, a low oak sideboard and framed abstract art on the back wall, a tall indoor branch arrangement, and a compact white dehumidifier on the right near the wood slat opening. Large windows with sheer linen curtains on the far left, soft daylight entering from the side, warm ivory walls, realistic floor reflections and contact shadows. Maintain clear visual separation between the air purifier, massage chair, and dehumidifier. Leave subtle negative space around the scene edges for room navigation labels. High-end Korean living editorial photography, photorealistic, no people, no text, no logos.
```

**제품 없는 배경을 먼저 만들 때의 지시:**

```text
Create the same living room composition but without any appliances or massage chair. Keep the floor, rug, sideboard, wall, curtains, and lighting consistent. Preserve realistic empty floor areas at the intended installation positions so later product compositing can inherit the same perspective and shadow direction.
```

**합성·후처리 지시:** 거실은 제품이 배경과 따로 노는 문제가 가장 쉽게 발생하는 장면입니다. 제품 PNG의 흰색·회색 가장자리와 배경의 색온도를 맞추고, 제품 하단에 실제 바닥 방향으로 부드러운 접지 그림자를 추가합니다. 제품 뒤의 벽·가구를 가리지 않도록 원본 배경의 구조를 우선하며, 제품 이미지의 투명 영역에 불필요한 흰색 사각형이 남지 않도록 알파 채널을 확인합니다.

### 2.4 큰방 — `rental-bedroom_2f55b638.jpg`

```text
A serene premium Korean bedroom in a warm modern home, viewed from the doorway. A large beige linen bed with softly rumpled bedding occupies the lower-left and center, a light-oak bedside table with a small warm table lamp, tall sheer curtains with gentle daylight in the center background, a woven lounge chair near the window, warm wood built-in wardrobe on the right, and a slim clothing care appliance naturally integrated into the wardrobe zone. Calm oatmeal, beige, muted walnut, and soft gray palette, realistic fabric texture, subtle late-morning light, restful quiet mood, editorial residential photography, physically correct perspective, no people, no text, no logos.
```

**합성·후처리 지시:** 매트리스는 침대의 실제 상단 면과 동일한 원근을 따라야 하며, 침구의 주름과 접촉 그림자가 사라지지 않도록 제품 레이어의 불투명도를 무리하게 높이지 않습니다. 의류관리기는 옷장 바닥과 수직을 맞추고, 오른쪽 벽과 바닥에 약한 반사·그림자를 추가합니다.

### 2.5 욕실 — `bathroom-water-softener-composited_ed701cbd.png`

```text
A premium Korean bathroom with warm beige limestone and light-oak cabinetry, photographed from the doorway at eye level. Wide frameless mirror above a calm double or extended vanity, clean matte brass or brushed metal fixtures, a small plant and minimal neutral toiletries, soft daylight entering from the left, integrated warm under-cabinet lighting, realistic water and stone textures, a clean toilet zone and an unobtrusive slim water-softener installation area near the lower-left cabinetry. Warm spa-like residential atmosphere, not a hotel showroom, photorealistic, natural perspective, no people, no text, no logos.
```

**제품 합성 지시:** 연수기는 하부장 옆 또는 지정 설치 영역에 실제 배관·벽면과 어울리는 크기로 배치합니다. 바닥과 벽의 경계에 접지 그림자를 만들고, 욕실의 따뜻한 반사광을 제품 흰색 표면에 아주 약하게 반영합니다. 비데는 변기 구조와 정확한 타원 원근이 맞아야 하며, 제품이 변기 위에 떠 보이지 않도록 좌석 접촉부의 그림자를 유지합니다.

### 2.6 주방 — `kitchen-water-purifier-composited_25dd5814.png`

```text
A spacious warm contemporary Korean kitchen with a large pale stone island in the foreground, light-oak and ivory flat-panel cabinetry, a clean built-in induction cooktop on the island, a dining table and chairs near the left window, vertical oak slat partition leading toward the living area, a tall natural branch arrangement, and a slim white countertop water purifier integrated on the right side of the back counter. Soft daylight, warm ivory walls, pale stone surfaces with physically accurate subtle reflections, calm premium residential editorial photography, generous clean composition, no people, no text, no visible logo.
```

**제품 합성 지시:** 정수기는 상판의 수평선과 수직 벽선을 기준으로 크기를 맞춥니다. 하부 접지 그림자는 상판 위에서 짧고 부드럽게 만들고, 제품 뒤쪽에 배경과 같은 방향의 약한 ambient occlusion을 추가합니다. 인덕션은 아일랜드 상판의 석재 무늬와 원근을 존중하며 빌트인처럼 보이게 합성합니다.

## 3. 제품 단독 이미지 프롬프트

제품 단독 이미지는 먼저 투명 배경 또는 완전히 균일한 밝은 배경으로 생성한 뒤, 배경 제거와 가장자리 정리를 거쳐 장면에 합성합니다. 제품 단독 생성 단계에서 배경을 복잡하게 만들면 실제 거실·주방·욕실과 색온도와 그림자가 충돌하므로 피합니다.

### 공통 제품 프롬프트

```text
A single premium Korean home appliance product, centered three-quarter front view, realistic commercial product photography, clean accurate geometry, matte white and warm gray materials, subtle premium detailing, physically plausible edges, soft studio light from upper left, a very faint grounding shadow directly beneath the product, isolated on a clean neutral warm-white background, no extra objects, no human, no text, no logo distortion, no watermark, high-resolution product catalog image, true-to-life proportions.
```

### 제품별 대상 문구

| 제품 | 제품 프롬프트에 추가할 문구 | 설치 장면 |
|---|---|---|
| 공기청정기 | `tall compact cylindrical-to-rectangular air purifier, subtle perforated intake surface, quiet premium white body` | 거실, 안마의자 왼쪽 |
| 안마의자 | `full-body reclining massage chair, soft gray upholstery, visible leg and shoulder massage modules, elegant compact silhouette` | 거실 중앙 |
| 제습기 | `compact white dehumidifier, clean vertical front panel, small air outlet, residential compact body` | 거실 오른쪽 |
| 정수기 | `slim countertop water purifier, minimal white housing, compact dispensing area, refined modern Korean appliance design` | 주방 오른쪽 상판 |
| 인덕션 | `black built-in induction cooktop with clean glass surface, minimal touch controls, flush-mounted profile` | 주방 아일랜드 |
| 비데 | `minimal smart bidet seat, white ceramic-compatible form, clean ergonomic contour, no exposed mechanical parts` | 욕실 변기 |
| 연수기 | `slim white household water softener, vertical compact cabinet, discreet pipe-access zone` | 욕실 하부장 옆 |
| 매트리스 | `premium beige layered mattress, realistic fabric quilting, clean rectangular edge, soft but structurally stable form` | 큰방 침대 |
| 의류관리기 | `slim upright clothing care appliance, warm silver or white front panel, subtle glass door, integrated wardrobe proportions` | 큰방 옷장 옆 |

## 4. 배경 자동 제거 프롬프트

AI 배경 제거 기능을 사용할 때는 다음 지시를 기본으로 사용합니다.

```text
Remove the entire studio background from the appliance. Preserve the exact external contour, handles, vents, glass, fabric texture, thin edges, and small feet. Create a clean transparent alpha channel. Do not crop the product, do not change its geometry, do not recolor the white body, do not remove internal holes or vents, do not add a shadow outside the product, do not leave a white halo, gray fringe, background rectangle, floor line, or reflection from the original studio.
```

**검수 기준:** 제품 가장자리를 200% 이상 확대해 흰색 테두리, 회색 후광, 원본 스튜디오 바닥선, 반투명 사각형이 없는지 확인합니다. 제품 하단의 그림자는 자동 제거 단계에서 삭제하고, 장면 합성 단계에서 배경의 조명 방향에 맞춰 다시 만듭니다.

## 5. 장면 합성 프롬프트

### 공통 합성 지시

```text
Composite the isolated appliance into the provided residential background. Match the camera perspective, focal length, scale, color temperature, local contrast, and light direction of the room. Anchor the appliance physically to the floor, countertop, bed, wardrobe, or toilet surface. Add a soft contact shadow at the exact contact area, a wider low-opacity ambient shadow, and a very subtle reflected light tint from the surrounding room. Keep the background architecture unchanged. Preserve the original product geometry and transparency. The final result must look like the appliance was photographed in the room, not pasted on top of it.
```

### 합성 네거티브 프롬프트

```text
pasted cutout, white rectangle, hard outline, wrong scale, floating appliance, detached shadow, shadow in the wrong direction, mismatched color temperature, oversharpened product, product covering important architecture, duplicated product, warped product geometry, incorrect perspective, excessive glow, fake reflection, background blur mismatch, artificial floor line, visible alpha fringe
```

### 작업 순서

| 순서 | 작업 | 확인 포인트 |
|---:|---|---|
| 1 | 배경을 먼저 확정 | 수평·수직선, 카메라 위치, 빛 방향, 설치 위치를 잠급니다. |
| 2 | 제품 단독 이미지 생성 | 제품 외곽선, 재질, 실제 비율, 전면 방향을 확인합니다. |
| 3 | 배경 제거 | 투명 PNG 또는 알파 채널을 만들고 흰색 후광을 제거합니다. |
| 4 | 크기·원근 조정 | 벽·바닥·상판·침대 기준선에 맞춥니다. |
| 5 | 접지 그림자 생성 | 실제 접점 바로 아래에는 짙고 짧게, 주변에는 넓고 옅게 만듭니다. |
| 6 | 색온도 보정 | 배경의 따뜻한 자연광과 제품의 중립 화이트를 맞춥니다. |
| 7 | 반사·ambient occlusion 추가 | 욕실·주방 상판·광택 제품에서만 약하게 사용합니다. |
| 8 | 100%와 200% 검수 | 가장자리, 배경 사각형, 크기, 그림자, 가구 가림을 확인합니다. |
| 9 | 데스크톱·모바일 크롭 확인 | 제품 마커와 제품 본체가 모두 보이는지 확인합니다. |

## 6. 현재 프로젝트의 배치 기준

다음 값은 `client/src/pages/Home.tsx`의 기본 카탈로그에 등록된 장면별 제품 배치 기준입니다. 관리자 카탈로그가 저장되면 관리자가 편집한 값이 우선될 수 있습니다.

| 장면 | 제품 | 데스크톱 위치 | 모바일 위치 | 제작 시 유의점 |
|---|---|---:|---:|---|
| 거실 | 공기청정기 | 36.5%, 59% | 10%, 63% | 안마의자 왼쪽, 본체 중앙에 마커 |
| 거실 | 안마의자 | 46%, 58% | 동일 기준 | 거실의 시각적 중심, 바닥 접지 그림자 필수 |
| 거실 | 제습기 | 83.5%, 61.5% | 88%, 68% | 오른쪽 벽과 충분한 여백 확보 |
| 주방 | 정수기 | 86%, 43% | 86%, 43% | 상판 수평과 제품 하단 일치 |
| 주방 | 인덕션 | 47%, 70% | 동일 기준 | 아일랜드 상판에 빌트인처럼 합성 |
| 욕실 | 비데 | 83.5%, 72% | 동일 기준 | 변기 좌석 원근과 접촉 그림자 일치 |
| 욕실 | 연수기 | 7.5%, 77% | 동일 기준 | 하부장·배관 설치 영역과 자연스럽게 연결 |
| 큰방 | 매트리스 | 35%, 74% | 동일 기준 | 침대 상단 원근·침구 접촉감 유지 |
| 큰방 | 의류관리기 | 82%, 61% | 동일 기준 | 옷장 옆 수직선과 바닥선 일치 |

위 위치는 제품 이미지의 중심점 또는 마커 기준 위치입니다. 실제 생성 이미지의 캔버스 안에서 제품이 차지하는 비율이 달라지면 같은 CSS 위치에서도 시각적 위치가 달라지므로, 제품 PNG의 여백을 먼저 정리해야 합니다.

## 7. 이미지 생성 시 피해야 할 요청 방식

“거실에 코웨이 제품을 많이 넣어 줘”처럼 제품과 배경을 한 번에 생성해 달라고 요청하면 제품 수·형태·브랜드 표기·원근·설치 위치가 불안정해집니다. 특히 제품 이미지가 배경에 포함된 상태에서 다시 제품을 올리면 중복 제품, 잘못된 그림자, 깨진 로고가 발생합니다.

가장 안정적인 방식은 **배경 생성 → 제품 단독 생성 → 배경 제거 → 장면별 합성 → 마커 위치 조정**의 5단계입니다. 제품이 배경에 자연스럽게 스며들어야 하는 경우에도, 제품의 구조와 카탈로그 이미지를 통제할 수 있도록 제품 레이어를 별도로 유지하는 편이 좋습니다.

## 8. 재생성 요청용 짧은 템플릿

```text
이전 장면과 같은 집, 같은 카메라 위치, 같은 렌즈, 같은 시간대, 같은 색온도를 유지한다. [장면 설명]을 생성한다. [제품 또는 설치 영역]은 실제 주거 공간의 비율과 원근에 맞춘다. 제품은 배경에 떠 있지 않고 바닥·상판·침대·옷장·변기에 물리적으로 접지되어야 한다. 자연스러운 접촉 그림자와 주변 반사광을 적용한다. 왼쪽 [또는 지정 영역]에는 한국어 안내 문구를 위한 낮은 복잡도의 여백을 남긴다. 따뜻한 오트밀·아이보리·연한 오크·절제된 테라코타 색감, 프리미엄 한국 주거 매거진 사진, photorealistic, no people, no text, no watermark.
```

## 9. 파일명 및 저장 원칙

장면 배경과 제품 단독 이미지는 역할이 구분되도록 파일명을 작성합니다. 예를 들어 `rental-exterior.jpg`는 장면 배경, `air-purifier.png`는 제품 투명 레이어, `bathroom-water-softener-composited.png`는 제품이 포함된 합성 결과를 뜻합니다. 웹 프로젝트 내부에는 대용량 원본을 저장하지 않고, 배포 가능한 스토리지 경로를 사용합니다. 새 이미지를 추가할 때에도 원본 작업 파일과 웹용 최종 파일을 구분해 관리합니다.

현재 코드에서 참조하는 주요 자산은 다음과 같습니다.

```text
/manus-storage/rental-exterior_bb502fb8.jpg
/manus-storage/rental-entry_407351a2.jpg
/manus-storage/coway-living-expanded_24f70988.jpg
/manus-storage/rental-bedroom_2f55b638.jpg
/manus-storage/bathroom-water-softener-composited_ed701cbd.png
/manus-storage/kitchen-water-purifier-composited_25dd5814.png
/manus-storage/air-purifier_7015fd9d.png
/manus-storage/massage-chair_f201ba04.png
/manus-storage/dehumidifier_a4afb4d0.png
/manus-storage/water-purifier_5bcf60f9.png
/manus-storage/induction_5a4af1a7.png
/manus-storage/bidet_7d051871.png
/manus-storage/water-softener_07fccdf4.png
/manus-storage/mattress_93b7e058.png
/manus-storage/style-care_d58792b6.png
```
