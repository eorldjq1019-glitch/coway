export interface ContainerDimensions {
  width: number;
  height: number;
}

export interface ImageDimensions {
  naturalWidth: number;
  naturalHeight: number;
}

export interface ContainRect {
  offsetX: number;
  offsetY: number;
  drawWidth: number;
  drawHeight: number;
}

/**
 * Calculates the exact drawn bounding box of an image fitted inside a container via `object-fit: contain`.
 */
export function calculateContainRect(
  container: ContainerDimensions,
  image: ImageDimensions
): ContainRect {
  const { width: cW, height: cH } = container;
  const { naturalWidth: iW, naturalHeight: iH } = image;

  if (cW <= 0 || cH <= 0 || iW <= 0 || iH <= 0) {
    return { offsetX: 0, offsetY: 0, drawWidth: Math.max(0, cW), drawHeight: Math.max(0, cH) };
  }

  const containerRatio = cW / cH;
  const imageRatio = iW / iH;

  let drawWidth = cW;
  let drawHeight = cH;
  let offsetX = 0;
  let offsetY = 0;

  if (containerRatio > imageRatio) {
    // Container is wider than image (horizontal letterbox)
    drawHeight = cH;
    drawWidth = cH * imageRatio;
    offsetX = (cW - drawWidth) / 2;
  } else {
    // Container is taller than image (vertical pillarbox)
    drawWidth = cW;
    drawHeight = cW / imageRatio;
    offsetY = (cH - drawHeight) / 2;
  }

  return {
    offsetX: Math.round(offsetX * 100) / 100,
    offsetY: Math.round(offsetY * 100) / 100,
    drawWidth: Math.round(drawWidth * 100) / 100,
    drawHeight: Math.round(drawHeight * 100) / 100,
  };
}

/**
 * Symbol exported for check-artifacts.mjs wired verification and floorplan pin mapping.
 */
export function containRect(
  containerWidth: number,
  containerHeight: number,
  naturalWidth: number,
  naturalHeight: number
): ContainRect {
  return calculateContainRect(
    { width: containerWidth, height: containerHeight },
    { naturalWidth, naturalHeight }
  );
}

/**
 * Maps a percentage coordinate (0-100) defined on the original image into container percentage coordinates.
 */
export function mapPinToContainerPercent(
  pinXPercent: number,
  pinYPercent: number,
  rect: ContainRect,
  container: ContainerDimensions
): { xPercent: number; yPercent: number; xPx: number; yPx: number } {
  const xPx = rect.offsetX + (pinXPercent / 100) * rect.drawWidth;
  const yPx = rect.offsetY + (pinYPercent / 100) * rect.drawHeight;

  const xPercent = container.width > 0 ? (xPx / container.width) * 100 : pinXPercent;
  const yPercent = container.height > 0 ? (yPx / container.height) * 100 : pinYPercent;

  return {
    xPercent: Math.round(xPercent * 100) / 100,
    yPercent: Math.round(yPercent * 100) / 100,
    xPx: Math.round(xPx),
    yPx: Math.round(yPx),
  };
}

export default containRect;
