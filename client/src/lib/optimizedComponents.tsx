/**
 * Optimized Component Wrappers
 *
 * Higher-order components and utilities for React performance optimization:
 * - React.memo wrappers with custom comparison
 * - Lazy loading utilities
 * - Performance tracking integration
 * - Render optimization helpers
 */

import React, { ComponentType, memo, lazy, Suspense, useMemo, useCallback } from "react";
import { useRenderTracking } from "./performance";

/**
 * Deep comparison function for React.memo
 */
export function deepEqual(obj1: any, obj2: any): boolean {
  if (obj1 === obj2) return true;

  if (obj1 == null || obj2 == null) return false;
  if (typeof obj1 !== "object" || typeof obj2 !== "object") return false;

  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);

  if (keys1.length !== keys2.length) return false;

  for (const key of keys1) {
    if (!keys2.includes(key)) return false;
    if (!deepEqual(obj1[key], obj2[key])) return false;
  }

  return true;
}

/**
 * Shallow comparison function for React.memo
 */
export function shallowEqual(obj1: any, obj2: any): boolean {
  if (obj1 === obj2) return true;

  if (obj1 == null || obj2 == null) return false;
  if (typeof obj1 !== "object" || typeof obj2 !== "object") return false;

  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);

  if (keys1.length !== keys2.length) return false;

  for (const key of keys1) {
    if (obj1[key] !== obj2[key]) return false;
  }

  return true;
}

/**
 * Create an optimized component with React.memo and performance tracking
 */
export function createOptimizedComponent<P extends object>(
  Component: ComponentType<P>,
  options?: {
    displayName?: string;
    compare?: (prevProps: P, nextProps: P) => boolean;
    trackPerformance?: boolean;
  }
): ComponentType<P> {
  const displayName =
    options?.displayName || Component.displayName || Component.name || "Component";

  const TrackedComponent: React.FC<P> = (props) => {
    if (options?.trackPerformance !== false) {
      useRenderTracking(displayName);
    }
    return <Component {...props} />;
  };

  TrackedComponent.displayName = `Optimized(${displayName})`;

  if (options?.compare) {
    return memo(TrackedComponent, options.compare);
  }

  return memo(TrackedComponent);
}

/**
 * Optimized HOC with shallow comparison
 */
export function withShallowCompare<P extends object>(
  Component: ComponentType<P>,
  displayName?: string
): ComponentType<P> {
  return createOptimizedComponent(Component, {
    displayName: displayName || Component.displayName || Component.name,
    compare: shallowEqual,
  });
}

/**
 * Optimized HOC with deep comparison (use sparingly)
 */
export function withDeepCompare<P extends object>(
  Component: ComponentType<P>,
  displayName?: string
): ComponentType<P> {
  return createOptimizedComponent(Component, {
    displayName: displayName || Component.displayName || Component.name,
    compare: deepEqual,
  });
}

/**
 * Loading fallback component
 */
export const LoadingFallback: React.FC<{ message?: string }> = ({ message = "Loading..." }) => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
      <p className="text-muted-foreground">{message}</p>
    </div>
  </div>
);

/**
 * Error boundary fallback component
 */
export const ErrorFallback: React.FC<{ error?: Error; resetError?: () => void }> = ({
  error,
  resetError,
}) => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="text-center max-w-md">
      <div className="text-destructive mb-4">
        <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
      </div>
      <h2 className="text-2xl font-bold mb-2">Something went wrong</h2>
      {error && <p className="text-sm text-muted-foreground mb-4">{error.message}</p>}
      {resetError && (
        <button
          onClick={resetError}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
        >
          Try again
        </button>
      )}
    </div>
  </div>
);

/**
 * Create a lazy-loaded component with custom loading fallback
 */
export function createLazyComponent<P extends object>(
  factory: () => Promise<{ default: ComponentType<P> }>,
  fallback?: React.ReactNode
): React.FC<P> {
  const LazyComponent = lazy(factory);

  return (props: P) => (
    <Suspense fallback={fallback || <LoadingFallback />}>
      <LazyComponent {...(props as any)} />
    </Suspense>
  );
}

/**
 * Optimized list item component
 */
export function createOptimizedListItem<T extends { id: string | number }>(
  ItemComponent: ComponentType<{ item: T; index: number }>,
  displayName?: string
): ComponentType<{ item: T; index: number }> {
  const OptimizedItem = memo(ItemComponent, (prevProps, nextProps) => {
    return (
      prevProps.item.id === nextProps.item.id &&
      prevProps.index === nextProps.index &&
      shallowEqual(prevProps.item, nextProps.item)
    );
  });

  OptimizedItem.displayName =
    displayName || `OptimizedListItem(${ItemComponent.displayName || ItemComponent.name})`;

  return OptimizedItem;
}

/**
 * Virtualized list wrapper for large datasets
 */
interface VirtualizedListProps<T> {
  items: T[];
  itemHeight: number;
  windowHeight: number;
  renderItem: (item: T, index: number) => React.ReactNode;
  overscan?: number;
}

export function VirtualizedList<T extends { id: string | number }>({
  items,
  itemHeight,
  windowHeight,
  renderItem,
  overscan = 3,
}: VirtualizedListProps<T>) {
  const [scrollTop, setScrollTop] = React.useState(0);

  const visibleStart = Math.floor(scrollTop / itemHeight);
  const visibleEnd = Math.ceil((scrollTop + windowHeight) / itemHeight);

  const start = Math.max(0, visibleStart - overscan);
  const end = Math.min(items.length, visibleEnd + overscan);

  const visibleItems = items.slice(start, end);

  const offsetY = start * itemHeight;
  const totalHeight = items.length * itemHeight;

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  return (
    <div style={{ height: windowHeight, overflow: "auto" }} onScroll={handleScroll}>
      <div style={{ height: totalHeight, position: "relative" }}>
        <div style={{ transform: `translateY(${offsetY}px)` }}>
          {visibleItems.map((item, index) => (
            <div key={item.id} style={{ height: itemHeight }}>
              {renderItem(item, start + index)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Memoized children wrapper
 */
export const MemoizedChildren: React.FC<{ children: React.ReactNode }> = memo(
  ({ children }) => <>{children}</>,
  () => true // Never re-render
);

/**
 * Optimized callback hook wrapper
 */
export function useOptimizedCallback<T extends (...args: any[]) => any>(
  callback: T,
  deps: React.DependencyList
): T {
  return useCallback(callback, deps);
}

/**
 * Optimized memo hook wrapper
 */
export function useOptimizedMemo<T>(factory: () => T, deps: React.DependencyList): T {
  return useMemo(factory, deps);
}

/**
 * Debounced state hook
 */
export function useDebouncedState<T>(
  initialValue: T,
  delay: number = 300
): [T, T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = React.useState<T>(initialValue);
  const [debouncedValue, setDebouncedValue] = React.useState<T>(initialValue);

  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return [value, debouncedValue, setValue];
}

/**
 * Throttled callback hook
 */
export function useThrottledCallback<T extends (...args: any[]) => any>(
  callback: T,
  delay: number = 300
): T {
  const lastRun = React.useRef(Date.now());

  return useCallback(
    ((...args: Parameters<T>) => {
      const now = Date.now();
      if (now - lastRun.current >= delay) {
        lastRun.current = now;
        return callback(...args);
      }
    }) as T,
    [callback, delay]
  );
}

/**
 * Intersection observer hook for lazy loading
 */
export function useIntersectionObserver(
  ref: React.RefObject<Element>,
  options?: IntersectionObserverInit
): boolean {
  const [isIntersecting, setIsIntersecting] = React.useState(false);

  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsIntersecting(entry.isIntersecting);
    }, options);

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [ref, options]);

  return isIntersecting;
}

/**
 * Lazy load component on intersection
 */
export function LazyLoadOnVisible<P extends object>({
  component: Component,
  fallback,
  ...props
}: {
  component: ComponentType<P>;
  fallback?: React.ReactNode;
} & P) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isVisible = useIntersectionObserver(ref, { threshold: 0.1 });
  const [hasBeenVisible, setHasBeenVisible] = React.useState(false);

  React.useEffect(() => {
    if (isVisible && !hasBeenVisible) {
      setHasBeenVisible(true);
    }
  }, [isVisible, hasBeenVisible]);

  return (
    <div ref={ref}>
      {hasBeenVisible ? (
        <Component {...(props as P)} />
      ) : (
        fallback || <div style={{ minHeight: "200px" }} />
      )}
    </div>
  );
}

/**
 * Performance-tracked component wrapper
 */
export function withPerformanceTracking<P extends object>(
  Component: ComponentType<P>,
  componentName: string
): ComponentType<P> {
  const TrackedComponent: React.FC<P> = (props) => {
    useRenderTracking(componentName);
    return <Component {...props} />;
  };

  TrackedComponent.displayName = `Tracked(${componentName})`;

  return TrackedComponent;
}

/**
 * Batch state updates for better performance
 */
export function useBatchedState<T>(initialState: T): [T, (updates: Partial<T>) => void] {
  const [state, setState] = React.useState<T>(initialState);
  const pendingUpdates = React.useRef<Partial<T>>({});
  const timeoutRef = React.useRef<NodeJS.Timeout>();

  const batchedSetState = useCallback((updates: Partial<T>) => {
    pendingUpdates.current = { ...pendingUpdates.current, ...updates };

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      setState((prev) => ({ ...prev, ...pendingUpdates.current }));
      pendingUpdates.current = {};
    }, 0);
  }, []);

  return [state, batchedSetState];
}

/**
 * Stable callback that never changes reference
 */
export function useStableCallback<T extends (...args: any[]) => any>(callback: T): T {
  const callbackRef = React.useRef(callback);

  React.useEffect(() => {
    callbackRef.current = callback;
  });

  return useCallback(
    ((...args: Parameters<T>) => {
      return callbackRef.current(...args);
    }) as T,
    []
  );
}

/**
 * Optimized event handler
 */
export function useOptimizedEventHandler<T extends (...args: any[]) => any>(
  handler: T,
  throttleMs?: number
): T {
  const stableHandler = useStableCallback(handler);

  if (throttleMs) {
    return useThrottledCallback(stableHandler, throttleMs);
  }

  return stableHandler;
}

// Export optimized components
export const OptimizedDiv = withShallowCompare(
  (props: React.HTMLAttributes<HTMLDivElement>) => <div {...props} />,
  "OptimizedDiv"
);

export const OptimizedButton = withShallowCompare(
  (props: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...props} />,
  "OptimizedButton"
);

export const OptimizedInput = withShallowCompare(
  (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
  "OptimizedInput"
);
