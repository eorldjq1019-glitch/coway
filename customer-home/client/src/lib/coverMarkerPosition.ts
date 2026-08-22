export type CoverFrame = { left: number; top: number; width: number; height: number };

export function getCoverFrame(
  imageWidth: number,
  imageHeight: number,
  containerWidth: number,
  containerHeight: number,
): CoverFrame {
  if (!imageWidth || !imageHeight || !containerWidth || !containerHeight) {
    return { left: 0, top: 0, width: containerWidth, height: containerHeight };
  }

  const scale = Math.max(containerWidth / imageWidth, containerHeight / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return { left: (containerWidth - width) / 2, top: (containerHeight - height) / 2, width, height };
}
