import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatFaNumber } from '../utils/format';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface AnimatedTabsProps<T extends string> {
  tabs: ReadonlyArray<TabItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  className?: string;
}

export function AnimatedTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  ariaLabel,
  className = '',
}: AnimatedTabsProps<T>) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });
  const [fadeStart, setFadeStart] = useState(false);
  const [fadeEnd, setFadeEnd] = useState(false);

  const updateIndicator = useCallback(() => {
    const container = scrollRef.current;
    const activeEl = tabRefs.current[activeId];
    if (!container || !activeEl) return;

    const cRect = container.getBoundingClientRect();
    const aRect = activeEl.getBoundingClientRect();
    // Calculate offset relative to container's scroll content in any direction (LTR or RTL)
    const left = aRect.left - cRect.left + container.scrollLeft;
    setIndicator({ left, width: aRect.width, ready: true });
  }, [activeId]);

  const updateFades = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 1) {
      setFadeStart(false);
      setFadeEnd(false);
      return;
    }

    // In RTL, modern browsers use negative scrollLeft (0 at start/right, -maxScroll at end/left)
    const isRtl = getComputedStyle(el).direction === 'rtl';
    if (isRtl) {
      const scrolled = Math.abs(el.scrollLeft);
      setFadeStart(scrolled > 4);
      setFadeEnd(scrolled < maxScroll - 4);
    } else {
      setFadeStart(el.scrollLeft > 4);
      setFadeEnd(el.scrollLeft < maxScroll - 4);
    }
  }, []);

  useLayoutEffect(() => {
    updateIndicator();
    updateFades();

    const activeEl = tabRefs.current[activeId];
    if (activeEl && scrollRef.current && scrollRef.current.scrollWidth > scrollRef.current.clientWidth) {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeId, tabs, updateFades, updateIndicator]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleScroll = () => {
      updateFades();
      updateIndicator();
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    const ro = new ResizeObserver(() => {
      updateIndicator();
      updateFades();
    });
    ro.observe(el);

    return () => {
      el.removeEventListener('scroll', handleScroll);
      ro.disconnect();
    };
  }, [updateFades, updateIndicator]);

  return (
    <div className={`relative border-b border-[var(--border)] ${className}`}>
      {/* Subtle horizontal fade-scroll edges */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 start-0 z-10 w-8 bg-gradient-to-l from-[var(--bg)] to-transparent transition-opacity duration-200 ${
          fadeStart ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 end-0 z-10 w-8 bg-gradient-to-r from-[var(--bg)] to-transparent transition-opacity duration-200 ${
          fadeEnd ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <div
        ref={scrollRef}
        role="tablist"
        aria-label={ariaLabel}
        className="no-scrollbar relative flex gap-6 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[tab.id] = node;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={`relative flex shrink-0 items-center gap-1.5 pb-3 text-[14px] font-medium transition-colors duration-200 ${
                isActive
                  ? 'text-[var(--text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                  {formatFaNumber(tab.count)}
                </span>
              )}
            </button>
          );
        })}

        {/* Animated sliding tab indicator */}
        <span
          aria-hidden="true"
          style={{
            width: `${indicator.width}px`,
            transform: `translate3d(${indicator.left}px, 0, 0)`,
            opacity: indicator.ready ? 1 : 0,
            transition: indicator.ready
              ? 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), width 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease'
              : 'none',
          }}
          className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-[var(--text)]"
        />
      </div>
    </div>
  );
}
