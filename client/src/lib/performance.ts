/**
 * Performance Monitoring Utilities
 *
 * Provides tools for monitoring and optimizing React application performance:
 * - Component render tracking
 * - Performance metrics collection
 * - Memory usage monitoring
 * - Network request tracking
 * - Custom performance marks
 */

import { useEffect, useRef, useCallback } from "react";

// Performance metrics storage
interface PerformanceMetric {
  name: string;
  duration: number;
  timestamp: number;
  type: "render" | "network" | "interaction" | "custom";
  metadata?: Record<string, any>;
}

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private maxMetrics = 1000; // Keep last 1000 metrics
  private enabled = process.env.NODE_ENV === "development";

  /**
   * Record a performance metric
   */
  recordMetric(metric: PerformanceMetric): void {
    if (!this.enabled) return;

    this.metrics.push(metric);

    // Keep only recent metrics
    if (this.metrics.length > this.maxMetrics) {
      this.metrics = this.metrics.slice(-this.maxMetrics);
    }

    // Log slow operations
    if (metric.duration > 100) {
      console.warn(
        `[Performance] Slow ${metric.type}: ${metric.name} took ${metric.duration}ms`,
        metric.metadata
      );
    }
  }

  /**
   * Get all metrics
   */
  getMetrics(): PerformanceMetric[] {
    return [...this.metrics];
  }

  /**
   * Get metrics by type
   */
  getMetricsByType(type: PerformanceMetric["type"]): PerformanceMetric[] {
    return this.metrics.filter((m) => m.type === type);
  }

  /**
   * Get average duration for a metric name
   */
  getAverageDuration(name: string): number {
    const filtered = this.metrics.filter((m) => m.name === name);
    if (filtered.length === 0) return 0;

    const total = filtered.reduce((sum, m) => sum + m.duration, 0);
    return total / filtered.length;
  }

  /**
   * Get performance summary
   */
  getSummary(): {
    totalMetrics: number;
    averageRenderTime: number;
    slowRenders: number;
    averageNetworkTime: number;
    slowNetworkRequests: number;
  } {
    const renders = this.getMetricsByType("render");
    const network = this.getMetricsByType("network");

    return {
      totalMetrics: this.metrics.length,
      averageRenderTime:
        renders.length > 0 ? renders.reduce((sum, m) => sum + m.duration, 0) / renders.length : 0,
      slowRenders: renders.filter((m) => m.duration > 16).length, // > 1 frame at 60fps
      averageNetworkTime:
        network.length > 0 ? network.reduce((sum, m) => sum + m.duration, 0) / network.length : 0,
      slowNetworkRequests: network.filter((m) => m.duration > 1000).length,
    };
  }

  /**
   * Clear all metrics
   */
  clear(): void {
    this.metrics = [];
  }

  /**
   * Enable/disable monitoring
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Check if monitoring is enabled
   */
  isEnabled(): boolean {
    return this.enabled;
  }
}

// Singleton instance
export const performanceMonitor = new PerformanceMonitor();

/**
 * React Hook: Track component render performance
 *
 * @example
 * function MyComponent() {
 *   useRenderTracking('MyComponent');
 *   return <div>Content</div>;
 * }
 */
export function useRenderTracking(componentName: string, metadata?: Record<string, any>) {
  const renderCount = useRef(0);
  const startTime = useRef(performance.now());

  useEffect(() => {
    renderCount.current += 1;
    const endTime = performance.now();
    const duration = endTime - startTime.current;

    performanceMonitor.recordMetric({
      name: componentName,
      duration,
      timestamp: Date.now(),
      type: "render",
      metadata: {
        renderCount: renderCount.current,
        ...metadata,
      },
    });

    startTime.current = performance.now();
  });
}

/**
 * React Hook: Track why a component re-rendered
 *
 * @example
 * useWhyDidYouUpdate('MyComponent', { prop1, prop2, state1 });
 */
export function useWhyDidYouUpdate(componentName: string, props: Record<string, any>) {
  const previousProps = useRef<Record<string, any>>();

  useEffect(() => {
    if (previousProps.current) {
      const changedProps: Record<string, { from: any; to: any }> = {};

      Object.keys(props).forEach((key) => {
        if (previousProps.current![key] !== props[key]) {
          changedProps[key] = {
            from: previousProps.current![key],
            to: props[key],
          };
        }
      });

      if (Object.keys(changedProps).length > 0) {
        console.log(`[Why Update] ${componentName}:`, changedProps);
      }
    }

    previousProps.current = props;
  });
}

/**
 * React Hook: Measure custom operation performance
 *
 * @example
 * const measurePerformance = usePerformanceMeasure('DataProcessing');
 * measurePerformance(() => {
 *   // expensive operation
 * });
 */
export function usePerformanceMeasure(operationName: string) {
  return useCallback(
    (operation: () => void, metadata?: Record<string, any>) => {
      const startTime = performance.now();
      operation();
      const endTime = performance.now();
      const duration = endTime - startTime;

      performanceMonitor.recordMetric({
        name: operationName,
        duration,
        timestamp: Date.now(),
        type: "custom",
        metadata,
      });

      return duration;
    },
    [operationName]
  );
}

/**
 * Debounce function for performance optimization
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;

  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null;
      func(...args);
    };

    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(later, wait);
  };
}

/**
 * Throttle function for performance optimization
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean = false;

  return function executedFunction(...args: Parameters<T>) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

/**
 * Memoize expensive computations
 */
export function memoize<T extends (...args: any[]) => any>(
  func: T,
  resolver?: (...args: Parameters<T>) => string
): T {
  const cache = new Map<string, ReturnType<T>>();

  return ((...args: Parameters<T>): ReturnType<T> => {
    const key = resolver ? resolver(...args) : JSON.stringify(args);

    if (cache.has(key)) {
      return cache.get(key)!;
    }

    const result = func(...args);
    cache.set(key, result);

    // Limit cache size
    if (cache.size > 100) {
      const firstKey = cache.keys().next().value;
      if (firstKey !== undefined) {
        cache.delete(firstKey);
      }
    }

    return result;
  }) as T;
}

/**
 * Measure Web Vitals
 */
export interface WebVitals {
  FCP?: number; // First Contentful Paint
  LCP?: number; // Largest Contentful Paint
  FID?: number; // First Input Delay
  CLS?: number; // Cumulative Layout Shift
  TTFB?: number; // Time to First Byte
}

class WebVitalsCollector {
  private vitals: WebVitals = {};
  private observers: PerformanceObserver[] = [];

  constructor() {
    this.observeWebVitals();
  }

  private observeWebVitals(): void {
    if (typeof window === "undefined") return;

    // Observe paint timing
    try {
      const paintObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === "first-contentful-paint") {
            this.vitals.FCP = entry.startTime;
          }
        }
      });
      paintObserver.observe({ entryTypes: ["paint"] });
      this.observers.push(paintObserver);
    } catch (e) {
      // Paint timing not supported
    }

    // Observe largest contentful paint
    try {
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1];
        this.vitals.LCP = lastEntry.startTime;
      });
      lcpObserver.observe({ entryTypes: ["largest-contentful-paint"] });
      this.observers.push(lcpObserver);
    } catch (e) {
      // LCP not supported
    }

    // Observe first input delay
    try {
      const fidObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === "first-input") {
            this.vitals.FID = (entry as any).processingStart - entry.startTime;
          }
        }
      });
      fidObserver.observe({ entryTypes: ["first-input"] });
      this.observers.push(fidObserver);
    } catch (e) {
      // FID not supported
    }

    // Observe cumulative layout shift
    try {
      let clsValue = 0;
      const clsObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!(entry as any).hadRecentInput) {
            clsValue += (entry as any).value;
            this.vitals.CLS = clsValue;
          }
        }
      });
      clsObserver.observe({ entryTypes: ["layout-shift"] });
      this.observers.push(clsObserver);
    } catch (e) {
      // CLS not supported
    }

    // Get navigation timing
    if (window.performance && window.performance.timing) {
      const timing = window.performance.timing;
      this.vitals.TTFB = timing.responseStart - timing.requestStart;
    }
  }

  getVitals(): WebVitals {
    return { ...this.vitals };
  }

  disconnect(): void {
    this.observers.forEach((observer) => observer.disconnect());
    this.observers = [];
  }
}

export const webVitalsCollector = new WebVitalsCollector();

/**
 * React Hook: Report Web Vitals
 */
export function useWebVitals(onVitals?: (vitals: WebVitals) => void) {
  useEffect(() => {
    const interval = setInterval(() => {
      const vitals = webVitalsCollector.getVitals();
      if (onVitals) {
        onVitals(vitals);
      }
    }, 5000); // Report every 5 seconds

    return () => clearInterval(interval);
  }, [onVitals]);
}

/**
 * Memory usage monitoring
 */
export function getMemoryUsage(): {
  used: number;
  total: number;
  limit: number;
  percentage: number;
} | null {
  if (typeof window === "undefined" || !(performance as any).memory) {
    return null;
  }

  const memory = (performance as any).memory;
  return {
    used: memory.usedJSHeapSize,
    total: memory.totalJSHeapSize,
    limit: memory.jsHeapSizeLimit,
    percentage: (memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100,
  };
}

/**
 * React Hook: Monitor memory usage
 */
export function useMemoryMonitor(threshold: number = 80) {
  useEffect(() => {
    const interval = setInterval(() => {
      const memory = getMemoryUsage();
      if (memory && memory.percentage > threshold) {
        console.warn(
          `[Memory] High memory usage: ${memory.percentage.toFixed(2)}%`,
          `(${(memory.used / 1024 / 1024).toFixed(2)} MB / ${(memory.limit / 1024 / 1024).toFixed(2)} MB)`
        );
      }
    }, 10000); // Check every 10 seconds

    return () => clearInterval(interval);
  }, [threshold]);
}

/**
 * Network performance tracking
 */
export function trackNetworkRequest(url: string, duration: number, metadata?: Record<string, any>) {
  performanceMonitor.recordMetric({
    name: url,
    duration,
    timestamp: Date.now(),
    type: "network",
    metadata,
  });
}

/**
 * Create a performance-tracked fetch wrapper
 */
export function createTrackedFetch() {
  return async function trackedFetch(url: string, options?: RequestInit): Promise<Response> {
    const startTime = performance.now();

    try {
      const response = await fetch(url, options);
      const endTime = performance.now();
      const duration = endTime - startTime;

      trackNetworkRequest(url, duration, {
        status: response.status,
        ok: response.ok,
        method: options?.method || "GET",
      });

      return response;
    } catch (error) {
      const endTime = performance.now();
      const duration = endTime - startTime;

      trackNetworkRequest(url, duration, {
        error: true,
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        method: options?.method || "GET",
      });

      throw error;
    }
  };
}

/**
 * Log performance summary to console
 */
export function logPerformanceSummary() {
  const summary = performanceMonitor.getSummary();
  const vitals = webVitalsCollector.getVitals();
  const memory = getMemoryUsage();

  console.group("📊 Performance Summary");
  console.log("Metrics:", summary);
  console.log("Web Vitals:", vitals);
  console.log("Memory:", memory);
  console.groupEnd();
}

// Export performance monitor for direct access
export { performanceMonitor as default };
