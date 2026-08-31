import React, { useState, useEffect } from "react";
import { X, Check, Eye, Plus } from "lucide-react";
import "./MobileProductModelSheet.css";

export interface ModelVariant {
  id: string;
  name: string;
  monthlyFee: number;
  discountFee: number;
  image: string;
  specs: string[];
  badge?: string;
}

export const CATEGORY_MODELS: Record<string, ModelVariant[]> = {
  purifier: [
    { id: "p1", name: "아이콘 정수기 2 (화이트)", monthlyFee: 29900, discountFee: 14900, image: "/products/coway_purifier.png", specs: ["가로 18cm 초슬림", "100℃ 초고온수"], badge: "베스트" },
    { id: "p2", name: "아이콘 얼음정수기 (실버)", monthlyFee: 34900, discountFee: 19900, image: "/products/coway_purifier.png", specs: ["듀얼 쾌속 제빙", "밀폐형 아이스룸"], badge: "인기" },
    { id: "p3", name: "스탠드 대용량 직수 정수기", monthlyFee: 27900, discountFee: 12900, image: "/products/coway_purifier.png", specs: ["대용량 연속 추출", "사무실/가정 겸용"] },
  ],
  air: [
    { id: "a1", name: "에어 카트리지 타워형 청정기", monthlyFee: 28900, discountFee: 13900, image: "/products/coway_air.png", specs: ["타워형 4D 입체 청정", "에어로 카트리지 필터"], badge: "베스트" },
    { id: "a2", name: "노블 공기청정기 2 (베이지)", monthlyFee: 34900, discountFee: 19900, image: "/products/coway_air.png", specs: ["에어 팝업 모션", "반려동물 집중 케어"], badge: "프리미엄" },
    { id: "a3", name: "사계절 듀얼 제습공청기", monthlyFee: 31900, discountFee: 16900, image: "/products/coway_dehumidifier.png", specs: ["강력 제습 + 공기청정", "에너지 1등급"] },
  ],
  bidet: [
    { id: "b1", name: "룰루 더블케어 비데 (살균)", monthlyFee: 24900, discountFee: 9900, image: "/products/coway_bidet.png", specs: ["전기분해수 99.9% 살균", "버블 도기 세척"], badge: "베스트" },
    { id: "b2", name: "노블 프리미엄 비데 (디지털)", monthlyFee: 29900, discountFee: 14900, image: "/products/coway_bidet.png", specs: ["스마트 리모컨 컨트롤", "풀 스테인리스 노즐"] },
  ],
  softener: [
    { id: "wf1", name: "클린워터 스파 연수기", monthlyFee: 22900, discountFee: 7900, image: "/products/coway_softener.png", specs: ["연수 연수화 시스템", "피부 보습 케어"], badge: "스파케어" },
    { id: "wf2", name: "클린워셔 듀얼 연수기 (자동재생)", monthlyFee: 25900, discountFee: 10900, image: "/products/coway_softener.png", specs: ["자동 재생 솔트 시스템", "미세 기포 탄산 스파"] },
  ],
  mattress: [
    { id: "m1", name: "비렉스 스마트 매트리스 (퀸)", monthlyFee: 49900, discountFee: 34900, image: "/products/coway_mattress.png", specs: ["스마트 셀 듀얼 경도 조절", "자동 체압 분산"], badge: "베스트" },
    { id: "m2", name: "비렉스 시그니처 매트리스 (킹)", monthlyFee: 55900, discountFee: 40900, image: "/products/coway_mattress.png", specs: ["최고급 유러피언 폼", "4계절 분리형 탑퍼"] },
  ],
  style: [
    { id: "s1", name: "스타일케어 의류청정기 (미러)", monthlyFee: 44900, discountFee: 29900, image: "/products/coway_style.png", specs: ["4단계 에어샷 먼지 제거", "저온제습 건조"], badge: "추천" },
    { id: "s2", name: "스타일케어 화이트 글래스", monthlyFee: 44900, discountFee: 29900, image: "/products/coway_style.png", specs: ["글래스 프리미엄 도어", "공간 제습 케어"] },
  ],
  induction: [
    { id: "i1", name: "노블 인덕션 전기레인지 (블랙)", monthlyFee: 39900, discountFee: 24900, image: "/products/coway_induction.png", specs: ["3구 올 프리존 3400W", "초고화력 터보"], badge: "베스트" },
    { id: "i2", name: "노블 인덕션 프리덤 (화이트)", monthlyFee: 41900, discountFee: 26900, image: "/products/coway_induction.png", specs: ["화이트 세라믹 글래스", "스마트 자동 조리"] },
  ],
  massage: [
    { id: "mc1", name: "비렉스 마인 콤팩트 안마의자", monthlyFee: 54900, discountFee: 39900, image: "/products/coway_massage.png", specs: ["콤팩트 리클라이너", "온열 릴랙스 3D 안마"], badge: "베스트" },
    { id: "mc2", name: "비렉스 페블체어 리클라이너", monthlyFee: 49900, discountFee: 34900, image: "/products/coway_massage.png", specs: ["인테리어 가구형 체어", "멀티 모션 틸팅"], badge: "인테리어" },
    { id: "mc3", name: "비렉스 시그니처 프리미엄 안마의자", monthlyFee: 69900, discountFee: 54900, image: "/products/coway_massage.png", specs: ["4D 심층 지압 마사지", "전신 무중력 에어셀"] },
  ],
};

interface MobileProductModelSheetProps {
  isOpen: boolean;
  onClose: () => void;
  categoryKey: string;
  categoryName: string;
  selectedModelId: string;
  onSelectModel: (model: ModelVariant) => void;
  onAddToCart?: (model: ModelVariant) => void;
  isAddedToCart?: boolean;
}

export function MobileProductModelSheet({
  isOpen,
  onClose,
  categoryKey,
  categoryName,
  selectedModelId,
  onSelectModel,
  onAddToCart,
  isAddedToCart = false,
}: MobileProductModelSheetProps) {
  const models = CATEGORY_MODELS[categoryKey] ?? CATEGORY_MODELS.purifier ?? [];
  const [activePreviewId, setActivePreviewId] = useState(selectedModelId);

  useEffect(() => {
    if (isOpen) {
      setActivePreviewId(selectedModelId || (models[0]?.id ?? ""));
    }
  }, [isOpen, selectedModelId, models]);

  if (!isOpen) return null;

  const currentPreview = models.find((m) => m.id === activePreviewId) ?? models[0];

  const handleApplyToShowroom = () => {
    if (currentPreview) {
      onSelectModel(currentPreview);
      onClose();
    }
  };

  const handleSelectAndApply = (model: ModelVariant) => {
    setActivePreviewId(model.id);
    onSelectModel(model);
    onClose();
  };

  return (
    <div className="mobile-model-sheet-backdrop" onClick={onClose}>
      <div className="mobile-model-sheet-container" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-drag-handle" />

        {/* 1. 심플하고 깔끔한 헤더 (잡다한 이모지/긴 설명 제거) */}
        <header className="sheet-header">
          <div className="sheet-title-group">
            <h3>{categoryName} 라인업 ({models.length})</h3>
          </div>
          <button type="button" className="sheet-close-btn" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </header>

        {/* 2. 상단 전시 윈도우: 탭 시 즉시 해당 모델로 쇼룸 보기 진행! */}
        <div
          className="sheet-live-viewfinder-window is-clickable"
          key={currentPreview?.id}
          onClick={handleApplyToShowroom}
          title="탭하여 이 모델로 쇼룸 보기"
        >
          <div className="viewfinder-image-box">
            <img src={currentPreview?.image} alt={currentPreview?.name} className="viewfinder-img" />
          </div>
          <div className="viewfinder-meta-box">
            <div className="viewfinder-badge-row">
              {currentPreview?.badge && <span className="viewfinder-badge">{currentPreview.badge}</span>}
              <span className="viewfinder-cat">{categoryName}</span>
              <span className="viewfinder-tap-hint"><Eye size={11} /> 탭하여 쇼룸 적용</span>
            </div>
            <h4 className="viewfinder-title">{currentPreview?.name}</h4>
            <div className="viewfinder-price-row">
              <span className="viewfinder-monthly">월 {currentPreview?.monthlyFee.toLocaleString()}원~</span>
              <span className="viewfinder-card">제휴카드 {currentPreview?.discountFee.toLocaleString()}원</span>
            </div>
            <div className="viewfinder-specs">
              {currentPreview?.specs.map((s) => (
                <span key={s} className="viewfinder-spec-chip">{s}</span>
              ))}
            </div>
          </div>
        </div>

        {/* 3. 하단 모델 리스트: 탭 시 비교 및 쇼룸 적용 */}
        <div className="sheet-models-list">
          {models.map((m) => {
            const isPreviewing = m.id === activePreviewId;
            return (
              <button
                key={m.id}
                type="button"
                className={`sheet-model-card ${isPreviewing ? "is-previewing" : ""}`}
                onClick={() => {
                  if (isPreviewing) {
                    handleApplyToShowroom();
                  } else {
                    setActivePreviewId(m.id);
                  }
                }}
              >
                <div className="sheet-model-thumb">
                  <img src={m.image} alt={m.name} />
                </div>
                <div className="sheet-model-details">
                  <h4>{m.name}</h4>
                  <div className="sheet-model-pricing">
                    <span className="monthly-bold">월 {m.monthlyFee.toLocaleString()}원~</span>
                  </div>
                </div>
                <div className="sheet-select-indicator">
                  {isPreviewing ? (
                    <span className="preview-active-tag"><Check size={12} /> 보는중 (탭시 적용)</span>
                  ) : (
                    <span className="preview-tap-btn">비교</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* 4. 하단 액션 버튼 바 */}
        <div className="sheet-bottom-actions-bar">
          <button
            type="button"
            className="sheet-apply-showroom-btn"
            onClick={handleApplyToShowroom}
          >
            <Eye size={15} />
            <span>이 모델로 쇼룸 보기</span>
          </button>
          {onAddToCart && currentPreview && (
            <button
              type="button"
              className={`sheet-cart-add-btn ${isAddedToCart ? "is-active" : ""}`}
              onClick={() => onAddToCart(currentPreview)}
            >
              {isAddedToCart ? <><Check size={15} /> 담김</> : <><Plus size={15} /> 플랜 담기</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
