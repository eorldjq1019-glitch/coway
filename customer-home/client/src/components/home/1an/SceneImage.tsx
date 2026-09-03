import React, { useState, useEffect } from "react";

interface SceneImageProps {
  src: string;
  alt: string;
  className?: string;
  isLowEnd?: boolean;
  onError?: () => void;
}

export function SceneImage({
  src,
  alt,
  className = "mobile-scene-bg-img",
  isLowEnd = false,
  onError,
}: SceneImageProps) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
  }, [src]);

  const webpSrc = src.endsWith(".jpg") ? src.replace(/\.jpg$/, ".webp") : undefined;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
      }}
    >
      {!loaded && (
        <div
          className="scene-image-skeleton"
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "var(--muted)",
            zIndex: 1,
          }}
        />
      )}
      <picture>
        {webpSrc && <source type="image/webp" srcSet={webpSrc} />}
        <img
          key={src}
          src={src}
          alt={alt}
          width={768}
          height={1376}
          className={className}
          loading={isLowEnd ? "lazy" : "eager"}
          // @ts-ignore fetchpriority is valid HTML5 in modern browsers
          fetchpriority={isLowEnd ? "auto" : "high"}
          onLoad={() => setLoaded(true)}
          onError={onError}
          style={{
            opacity: loaded ? 1 : 0,
            transition: "opacity 0.25s ease-in-out",
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </picture>
    </div>
  );
}
