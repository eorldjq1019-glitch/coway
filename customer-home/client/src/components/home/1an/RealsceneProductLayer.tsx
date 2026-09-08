import React from "react";

interface Props {
  /** 앵커 + 고객 이동량이 반영된 최종 위치 (%) */
  centerX: number;
  bottomY: number;
  dragging: boolean;
  draggable: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerEnd: () => void;
  /** useProductZoom이 넘겨주는 확대·이동 래퍼 속성 */
  wrapperProps: Record<string, unknown>;
  displayStyle: React.CSSProperties;
  fullSrc: string;
  thumbSrc: string;
  fullLoaded: boolean;
  onFullLoad: () => void;
  onImgError: () => void;
  imgRef: React.RefObject<HTMLImageElement | null>;
  altText: string;
  applianceShape: string;
  showFloorShadow: boolean;
  surfaceShadow: boolean;
}

/**
 * 방 배경 위에 놓이는 제품 레이어.
 * 위치는 앵커가, 크기는 균일 규칙과 제품별 배율이 정한다.
 * 고객은 배경 안에서만 조금씩 끌어 옮길 수 있다.
 */
export function RealsceneProductLayer({
  centerX, bottomY, dragging, draggable,
  onPointerDown, onPointerMove, onPointerEnd,
  wrapperProps, displayStyle, fullSrc, thumbSrc, fullLoaded,
  onFullLoad, onImgError, imgRef, altText, applianceShape,
  showFloorShadow, surfaceShadow,
}: Props) {
  return (
    <div
      className="realscene-nukki-stage"
      style={{
        left: `${centerX}%`,
        bottom: `${100 - bottomY}%`,
        transform: "translateX(-50%)",
        touchAction: dragging ? "none" : undefined,
        cursor: !draggable ? undefined : dragging ? "grabbing" : "grab",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <div {...wrapperProps} className="realscene-zoom-wrapper">
        <picture className="realscene-product-picture">
          {!fullLoaded && thumbSrc && (
            <img
              src={thumbSrc}
              alt=""
              className={`realscene-product-img realscene-product-placeholder is-${applianceShape}`}
              style={{ ...displayStyle, filter: "blur(6px)", position: "absolute" }}
              aria-hidden="true"
              draggable={false}
            />
          )}
          <img
            ref={imgRef}
            src={fullSrc}
            decoding="async"
            alt={altText}
            className={`realscene-product-img mobile-scene-bg-img is-${applianceShape}`}
            style={displayStyle}
            onLoad={onFullLoad}
            onError={onImgError}
            draggable={false}
          />
          {showFloorShadow && <div className={`realscene-floor-shadow ${surfaceShadow ? "is-surface" : ""}`} />}
        </picture>
      </div>
    </div>
  );
}
