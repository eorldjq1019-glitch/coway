# SPEC — `/promo` 프로모션 랜딩 기능 명세

> 톤: 화이트 앤 블랙 2모드(COWAY_TONE_BW_CH 이후 토큰 사용, 하드코딩 색 0). 유지보수: **콘텐츠는 `promoContent.ts` 한 파일**, 섹션은 각각 독립 컴포넌트, 데이터는 기존 API.

## 1. 파일과 책임
| 파일 | 책임 | 상한 |
|---|---|---|
| `client/src/pages/Promo.tsx` | 섹션 조립 + 고정 바 + 접수 완료 상태 | 120줄 |
| `client/src/components/promo/promoContent.ts` | **편집 지점 1곳**: 브랜드명·헤드라인·서브·혜택 배열(제목/설명)·절차 3단계·"왜 공식대리점" 문장·품목별 히어로/카드 이미지 매핑(`category → /products/coway_*.png`)·제품 표시 순서·CTA 문구 키 | 120줄 |
| `client/src/components/promo/PromoHero.tsx` | 아이브로우(브랜드명)·헤드라인·서브·품목 이미지 1장 | 80줄 |
| `client/src/components/promo/PromoBenefits.tsx` | 혜택 4~5칸(텍스트만, 아이콘 없음) | 60줄 |
| `client/src/components/promo/PromoProducts.tsx` | 제품 카드 8~12장: `useHomeProducts()`(기존 `trpc.products.published`)에서 published 제품을 `promoContent.productOrder` 로 정렬, 카드 = 품목 이미지 + 이름 + 월 렌탈료(`monthlyFee`) + 의무기간 표기. 가격 하드코딩 0 | 120줄 |
| `client/src/components/promo/PromoWhy.tsx` | "왜 공식대리점인가" 3~4문장 + 출처 각주 | 60줄 |
| `client/src/components/promo/PromoSteps.tsx` | 절차 3단계(번호·제목·설명) | 50줄 |
| `client/src/components/promo/PromoConsultBar.tsx` | 하단 고정 바: 이름·전화(010 자동 하이픈 `formatPhoneInput`)·희망 품목 select(`promoContent.productOrder` 라벨)·개인정보 동의 체크(`/privacy` 링크)·제출. 375px 에서는 접힌 1줄("무료 상담 신청") → 탭하면 펼침 | 150줄 |
| `client/src/components/promo/usePromoSubmit.ts` | 제출 훅: `trpc.consultations.create.useMutation` 에 `LeadInputSchema` 형식으로 매핑 — `idempotencyKey: crypto.randomUUID()`, `name`, `phone`, `preferredAt: new Date(Date.now()+60*60*1000).toISOString()`, `planJson: { productIds: [선택 품목 id 또는 빈 배열], monthlyTotal: 0, term: … 기존 타입 최소값 }`, `consent: true`, `source: { channel: "promo", utm_source, utm_medium, utm_campaign, utm_content, utm_term, landing: "/promo" }`, `website: ""`(허니팟 비움). UTM 은 `useUtmParams()` 로 첫 진입 시 읽어 `sessionStorage` 에 보관 | 120줄 |
| `client/src/components/promo/useUtmParams.ts` | `location.search` 의 `utm_*`·`fbclid` 파싱 → sessionStorage `promo_utm`(JSON). 순수 파서 `parseUtm(search)` 분리(테스트) | 50줄 |
| `client/src/components/promo/promo.test.ts` | `parseUtm` 3건, `promoContent` 무결성(혜택 ≥4·절차 3·이미지 경로가 `/products/` 로 시작·품목 순서 중복 0) | — |
| `client/src/App.tsx` | `<Route path="/promo" component={Promo} />` 1줄(lazy) | 기존 |
| `client/src/locales/{ko,en,ja,zh,id,ms,th,vi}.json` | `promo.*` 키(§4) | 기존 |
| `client/src/components/home/SiteFooter.tsx` | 재사용(`business_info` 설정 → 상호·대표·사업자번호·주소·고객센터). 수정 없음 | — |

## 2. 데이터·연결
- 제품: `useHomeProducts()` 결과 중 `published` 제품만, `promoContent.productOrder`(카테고리 키 배열)에 있는 카테고리를 그 순서로, 카테고리당 최대 2개. 가격 필드는 `shared/categoryLabels.ts:37` `monthlyFee`(null 이면 "상담 시 안내").
- 접수: 기존 `consultations.create`(`server/routers/consultations.ts:143-163`). 서버 변경 0. 관리자 상담함에는 `source.channel === "promo"` 로 들어간다(표식 UI 는 후속).
- 사업자 정보: `SiteFooter` 가 `publicConfigs` 의 `business_info` 를 읽는다(`SiteFooter.tsx:20`) — 랜딩 푸터는 그대로 재사용, 값이 비면 관리자 설정 안내 자리표시(고객에겐 빈칸 대신 "상호·사업자 정보 준비 중" 1줄).
- 이미지: `client/public/products/coway_{purifier,air,bidet,softener,mattress,massage,induction,style,dehumidifier}.png` — `promoContent.categoryImage` 매핑. 히어로는 `purifier`.

## 3. 섹션 순서(모바일 375 기준)
1. 히어로: 아이브로우 "코웨이 더좋은 공식대리점", 헤드라인(`promo.hero.title`), 서브, 품목 이미지, 1차 CTA(고정 바로 스크롤·펼침).
2. 혜택 4~5칸(레퍼런스 항목: 최대 지원·당일 설치 지원·전 모델 렌탈료 N개월 면제·동시구매 최대 10% 할인·타사 보상 지원 — **값은 promoContent 에서 수정**, 화면엔 "프로모션 기간·조건은 상담 시 안내" 각주).
3. 인기 제품 카드.
4. 왜 공식대리점인가(문장 + 각주).
5. 절차 3단계.
6. 2차 CTA 블록(고정 바와 같은 훅).
7. `SiteFooter`.
- 고정 바: 항상 하단. 제출 성공 → 바가 "접수됐습니다. 담당자가 곧 연락드립니다"(`promo.done`) 로 바뀌고 5초 뒤 초기화. 실패 → 토스트(기존 sonner) + 입력 유지. 이름·전화 미입력 → 필드 오류 문구(`useConsultValidation` 재사용 가능하면 사용).

## 4. i18n 키(8개 로케일 실번역)
`promo.brand`(코웨이 더좋은 공식대리점) · `promo.hero.title` · `promo.hero.sub` · `promo.hero.cta` · `promo.benefits.title` · `promo.benefits.note` · `promo.products.title` · `promo.products.askPrice` · `promo.why.title` · `promo.why.p1..p3` · `promo.why.source` · `promo.steps.title` · `promo.steps.1..3.title/.desc` · `promo.bar.name` · `promo.bar.phone` · `promo.bar.product` · `promo.bar.consent` · `promo.bar.submit` · `promo.bar.collapsed` · `promo.done` · `promo.error` · `promo.footer.pending`. 혜택 항목·절차 문구는 promoContent 가 **키 이름**을 들고 로케일이 값을 든다(문구 수정 = 로케일 파일, 항목 추가/삭제 = promoContent).

## 5. 비기능
- 새 패키지 0, 새 라우트 1(`/promo`), 새 컬렉션 0, 서버 0.
- 흑백 토큰만(`bg-background text-foreground bg-muted border-border`), 이모지·그라데이션·글로우·장식 아이콘 0, 카드 `rounded-lg`, 그림자 없음.
- LCP: 히어로 이미지 `<img fetchpriority="high">` + 명시 width/height. 카드 이미지 `loading="lazy"`.
- 접근성: 고정 바 `role="region" aria-label`, 입력 label 연결, 동의 체크 필수.
- 375px: 카드 1열, 혜택 2열, 고정 바 접힘 상태 높이 56px.

## 6. 자체 팔레트 및 호스트 라우팅 규격 (2026-09-18 추가)

### 팔레트 토큰
| 토큰 | 값 | 명도 대비 (배경 대비) | 용도 |
|---|---|---|---|
| `--background` | `#ffffff` | - | 랜딩 배경 |
| `--foreground` | `#0b1f33` | 16:1 (흰 배경) | 본문 및 주요 텍스트 |
| `--card` | `#ffffff` | - | 카드 배경 |
| `--card-foreground` | `#0b1f33` | 16:1 (흰 배경) | 카드 텍스트 |
| `--muted` | `#eef5fb` | - | 교대 섹션 배경 |
| `--muted-foreground` | `#4a5b6b` | 7.0:1 (흰 배경) | 보조 설명 텍스트 |
| `--border` | `#d6e4f0` | - | 카드 및 입력칸 테두리 |
| `--input` | `#d6e4f0` | - | 입력칸 테두리 |
| `--primary` | `#0b6bcb` | 5.4:1 (흰 배경) | 주요 버튼 및 포인트 파랑 |
| `--primary-foreground` | `#ffffff` | 5.4:1 (파랑 위) | 버튼 텍스트 |
| `--accent` | `#e6f3ff` | - | 번호 배지 배경 |
| `--accent-foreground` | `#0b1f33` | 15:1 | 배지 텍스트 |
| `--promo-sky` | `#e6f3ff` | - | 히어로 상단 그라데이션 |
| `--promo-sky-deep` | `#c9e4fb` | - | 히어로 하단 그라데이션 |
| `--promo-blue` | `#0b6bcb` | 5.4:1 (흰 배경) | 코웨이 블루, 혜택 바 |
| `--promo-navy` | `#0b1f33` | 16:1 (흰 배경) | 하단 상담 바 배경, 히어로 제목 |

### 경로 난수(`/p/<난수>`) 및 slug 규격 (2026-09-18 대체)
> status: 대체됨 → /p/<난수> (기존 promoHost.ts 서브도메인 방식 폐기)

- **규격**: `SLUG_RE = /^[a-z0-9]{6,12}$/`
- **문자셋**: `abcdefghjkmnpqrstuvwxyz23456789` (31자, 혼동 문자 i, l, o, 0, 1 제외)
- **생성 함수**: `generateLandingSlug(len = 8)` (`crypto.getRandomValues`)
- **정규화**: `normalizeLandingSlug(raw)` (소문자화, trim, 정규식 검증 실패 시 null)
- **라우트**: `/p/:slug` 및 `/:lang/p/:slug` (기존 `/promo`, `/:lang/promo` 유지)
- **Canonical**: 현재 경로 그대로(`${window.location.origin}${window.location.pathname}`)

### 상담 접수 source 필드 매핑
| 필드명 | 타입 | 값 예시 | 설명 |
|---|---|---|---|
| `channel` | `string` | `"promo"` | 프로모션 랜딩 유입 고정 |
| `landing` | `string` | `"/p/abc123"` 또는 `"/promo"` | 랜딩 URL 경로 (`slug` 존재 시 `/p/${slug}`) |
| `landingSlug` | `string \| undefined` | `"abc123"` | 고유 경로 난수 (미제공 시 undefined) |
| `utm_source` | `string \| undefined` | `"meta"` | 유입 광고 매체 |
| `utm_medium` | `string \| undefined` | `"cpc"` | 마케팅 매체 유형 |
| `utm_campaign` | `string \| undefined` | `"summer2026"` | 캠페인 식별자 |
| `utm_content` | `string \| undefined` | `"banner_a"` | 광고 소재 구분 |
| `utm_term` | `string \| undefined` | `"purifier"` | 검색 키워드 |
| `fbclid` | `string \| undefined` | `"..."` | 메타 클릭 식별자 |

