# PROGRESS_UX4 — 코웨이 공식 생활 사진 반영

## 1. 복사한 파일과 크기
### customer-home/client/public/assets/life/
- `life-purifier-kitchen.webp`: 6,674 bytes (6.5 KB)
- `life-icepurifier-cafe.webp`: 24,764 bytes (24.2 KB)
- `life-air-livingroom.webp`: 46,152 bytes (45.1 KB)
- `life-bedroom-sunlight.webp`: 22,030 bytes (21.5 KB)
- `life-softener-bath.webp`: 14,914 bytes (14.6 KB)
- `life-clothes-care.webp`: 15,822 bytes (15.5 KB)
- `PROVENANCE.json`: 2,099 bytes (2.0 KB)

### partners-recruiting/client/public/life/
- `life-purifier-kitchen.webp`: 6,674 bytes (6.5 KB)
- `life-air-livingroom.webp`: 46,152 bytes (45.1 KB)
- `life-bedroom-cream.webp`: 28,126 bytes (27.5 KB)
- `life-softener-bath.webp`: 14,914 bytes (14.6 KB)
- `PROVENANCE.json`: 2,099 bytes (2.0 KB)

## 2. 추가한 로케일 키 (8개 로케일: ko, en, ja, zh, ms, th, id, vi)
- `promo.hero.imageAlt`
- `promo.life.title`
- `promo.life.icepurifier`
- `promo.life.air`
- `promo.life.bedroom`
- `promo.life.softener`
- `promo.life.clothes`
- `promo.life.note`

## 3. 파일별 줄 수 (200줄 원칙 엄수)
- `customer-home/client/src/components/promo/PromoHero.tsx`: 56 lines
- `customer-home/client/src/components/promo/PromoHero.test.tsx`: 51 lines
- `customer-home/client/src/components/promo/promoContent.ts`: 73 lines
- `customer-home/client/src/components/promo/promo.test.ts`: 192 lines
- `customer-home/client/src/components/promo/PromoLifestyle.tsx`: 53 lines
- `customer-home/client/src/components/promo/PromoLifestyle.test.tsx`: 50 lines
- `customer-home/client/src/pages/Promo.tsx`: 117 lines
- `partners-recruiting/client/src/components/ProductLifeStrip.tsx`: 46 lines
- `partners-recruiting/client/src/components/ProductLifeStrip.test.tsx`: 29 lines
- `partners-recruiting/client/src/pages/Home.tsx`: 146 lines

## 4. verify 끝 10줄
```
 RUN  v4.1.11 A:/안티그래비티/코웨이-laneUX/partners-recruiting


 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  19:30:29
   Duration  1.59s (transform 55ms, setup 37ms, import 212ms, tests 35ms, environment 1.08s)

⚠️  예외 허용: brand/wallet-front.webp (327.7 KB, 상한 400KB)
✅ [check-assets] All public images are within the 200KB limit.
```
