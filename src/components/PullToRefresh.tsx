import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, Loader2 } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  isRefreshing: boolean;
  children: ReactNode;
}

const THRESHOLD_PX = 68;
const MAX_PULL_PX = 104;

export function PullToRefresh({ onRefresh, isRefreshing, children }: PullToRefreshProps) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startYRef = useRef<number | null>(null);
  const isPullingRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const onRefreshRef = useRef(onRefresh);
  const isRefreshingRef = useRef(isRefreshing);

  onRefreshRef.current = onRefresh;
  isRefreshingRef.current = isRefreshing;

  useEffect(() => {
    const handleTouchStart = (e: TouchEvent) => {
      if (isRefreshingRef.current) return;
      if (window.scrollY > 0) {
        startYRef.current = null;
        return;
      }
      if (e.touches.length !== 1) return;
      startYRef.current = e.touches[0].clientY;
      isPullingRef.current = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (startYRef.current === null || isRefreshingRef.current) return;
      const currentY = e.touches[0].clientY;
      const deltaY = currentY - startYRef.current;

      // Only intercept downward pull when already at top of document
      if (deltaY > 0 && window.scrollY <= 0) {
        e.preventDefault();
        isPullingRef.current = true;
        const resisted = Math.min(MAX_PULL_PX, deltaY * 0.48);
        pullDistanceRef.current = resisted;
        setIsDragging(true);
        setPullDistance(resisted);
      } else if (isPullingRef.current) {
        pullDistanceRef.current = 0;
        setPullDistance(0);
        setIsDragging(false);
      }
    };

    const handleTouchEnd = () => {
      if (startYRef.current === null) return;
      const shouldRefresh = isPullingRef.current && pullDistanceRef.current >= THRESHOLD_PX;

      startYRef.current = null;
      isPullingRef.current = false;
      pullDistanceRef.current = 0;
      setIsDragging(false);
      setPullDistance(0);

      if (shouldRefresh && !isRefreshingRef.current) {
        void onRefreshRef.current();
      }
    };

    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchmove', handleTouchMove, { passive: false });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });
    document.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
      document.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, []);

  const visibleHeight = isRefreshing ? 48 : pullDistance;
  const isReady = pullDistance >= THRESHOLD_PX;
  const showIndicator = visibleHeight > 4 || isRefreshing;

  return (
    <div className="relative">
      <div
        aria-hidden={!showIndicator}
        style={{
          height: `${visibleHeight}px`,
          transition: isDragging ? 'none' : 'height 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="flex items-center justify-center overflow-hidden"
      >
        <div
          className={`inline-flex items-center gap-2 text-[13px] transition-opacity ${
            showIndicator ? 'opacity-100' : 'opacity-0'
          } ${
            isReady || isRefreshing
              ? 'text-[var(--text)]'
              : 'text-[var(--text-muted)]'
          }`}
        >
          {isRefreshing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              <span>در حال بروزرسانی</span>
            </>
          ) : (
            <>
              <ArrowDown
                className={`h-4 w-4 transition-transform duration-150 ${
                  isReady ? 'rotate-180' : 'rotate-0'
                }`}
                strokeWidth={1.5}
              />
              <span>{isReady ? 'رها کنید تا بروزرسانی شود' : 'برای بروزرسانی به پایین بکشید'}</span>
            </>
          )}
        </div>
      </div>

      {children}
    </div>
  );
}
