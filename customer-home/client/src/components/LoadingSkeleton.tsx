type LoadingSkeletonProps = {
  lines?: number;
  className?: string;
};

export function LoadingSkeleton({ lines = 3, className = "" }: LoadingSkeletonProps) {
  return (
    <div
      className={`loading-skeleton ${className}`}
      role="status"
      aria-label="내용을 불러오는 중"
    >
      <i />
      <i />
      <i />
      {Array.from({ length: Math.max(0, lines - 3) }).map((_, index) => (
        <i key={index} />
      ))}
      <span className="sr-only">내용을 불러오는 중입니다.</span>
    </div>
  );
}
