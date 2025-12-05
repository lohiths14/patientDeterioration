/**
 * Caching Middleware
 *
 * Express middleware for automatic route caching with Redis.
 * Provides smart caching strategies based on route patterns.
 */

import type { Request, Response, NextFunction } from 'express';
import { redisCache, patientCache, mlCache } from '../lib/redis-cache';

/**
 * Cache middleware options
 */
interface CacheMiddlewareOptions {
  ttl?: number;
  namespace?: string;
  keyGenerator?: (req: Request) => string;
  condition?: (req: Request) => boolean;
  invalidateOn?: string[];
}

/**
 * Generate cache key from request
 */
function generateCacheKey(req: Request): string {
  const { method, originalUrl, path, query } = req;
  const queryString = Object.keys(query)
    .sort()
    .map(key => `${key}=${query[key]}`)
    .join('&');

  return `${method}:${path}${queryString ? `?${queryString}` : ''}`;
}

/**
 * Cache middleware factory
 */
export function cacheMiddleware(options: CacheMiddlewareOptions = {}) {
  const {
    ttl = 300,
    namespace = 'routes',
    keyGenerator = generateCacheKey,
    condition = () => true,
    invalidateOn = []
  } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    // Only cache GET requests by default
    if (req.method !== 'GET') {
      return next();
    }

    // Check condition
    if (!condition(req)) {
      return next();
    }

    try {
      const cacheKey = keyGenerator(req);

      // Try to get from cache
      const cached = await redisCache.get(cacheKey, { namespace, ttl });

      if (cached) {
        console.log(`[Cache] HIT: ${cacheKey}`);
        return res.json(cached);
      }

      console.log(`[Cache] MISS: ${cacheKey}`);

      // Store original res.json
      const originalJson = res.json.bind(res);

      // Override res.json to cache response
      res.json = function (body: any) {
        // Cache the response
        redisCache.set(cacheKey, body, { namespace, ttl }).catch(err => {
          console.error('[Cache] Error storing response:', err);
        });

        // Call original json method
        return originalJson(body);
      };

      next();
    } catch (error) {
      console.error('[Cache] Middleware error:', error);
      next();
    }
  };
}

/**
 * Cache invalidation middleware
 */
export function invalidateCacheMiddleware(patterns: string | string[], namespace?: string) {
  const patternArray = Array.isArray(patterns) ? patterns : [patterns];

  return async (req: Request, res: Response, next: NextFunction) => {
    // Store original res.json
    const originalJson = res.json.bind(res);
    const originalSend = res.send.bind(res);

    // Override to invalidate after successful response
    const invalidateCache = async () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        for (const pattern of patternArray) {
          try {
            const count = await redisCache.invalidatePattern(pattern, { namespace });
            console.log(`[Cache] Invalidated ${count} entries matching: ${pattern}`);
          } catch (error) {
            console.error('[Cache] Invalidation error:', error);
          }
        }
      }
    };

    res.json = function (body: any) {
      invalidateCache().catch(console.error);
      return originalJson(body);
    };

    res.send = function (body: any) {
      invalidateCache().catch(console.error);
      return originalSend(body);
    };

    next();
  };
}

/**
 * Patient-specific caching middleware
 */
export const cachePatientData = cacheMiddleware({
  ttl: 300, // 5 minutes
  namespace: 'patients',
  keyGenerator: (req) => {
    const patientId = req.params.id || req.query.patientId;
    return `patient:${patientId}`;
  },
  condition: (req) => !!req.params.id || !!req.query.patientId,
});

/**
 * ML predictions caching middleware
 */
export const cachePredictions = cacheMiddleware({
  ttl: 600, // 10 minutes
  namespace: 'ml',
  keyGenerator: (req) => {
    const patientId = req.params.id || req.query.patientId || req.body.patientId;
    const predictionType = req.path.split('/').pop();
    return `prediction:${predictionType}:${patientId}`;
  },
});

/**
 * Dashboard data caching middleware
 */
export const cacheDashboard = cacheMiddleware({
  ttl: 60, // 1 minute
  namespace: 'dashboard',
  keyGenerator: (req) => {
    const ward = req.query.ward || 'all';
    const risk = req.query.risk || 'all';
    return `dashboard:${ward}:${risk}`;
  },
});

/**
 * Alerts caching middleware
 */
export const cacheAlerts = cacheMiddleware({
  ttl: 30, // 30 seconds
  namespace: 'alerts',
  keyGenerator: (req) => {
    const status = req.query.status || 'all';
    const priority = req.query.priority || 'all';
    return `alerts:${status}:${priority}`;
  },
});

/**
 * Invalidate patient cache on updates
 */
export const invalidatePatientCache = invalidateCacheMiddleware('patient:*', 'patients');

/**
 * Invalidate ML cache on updates
 */
export const invalidateMLCache = invalidateCacheMiddleware('prediction:*', 'ml');

/**
 * Invalidate dashboard cache on updates
 */
export const invalidateDashboardCache = invalidateCacheMiddleware('dashboard:*', 'dashboard');

/**
 * Smart cache invalidation based on route
 */
export function smartCacheInvalidation(req: Request, res: Response, next: NextFunction) {
  const { path, method } = req;

  // Only invalidate on mutations
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    return next();
  }

  const invalidationMap: Record<string, string[]> = {
    '/api/patients': ['patient:*', 'dashboard:*'],
    '/api/alerts': ['alerts:*', 'dashboard:*'],
    '/api/vitals': ['patient:*', 'vitals:*', 'prediction:*'],
    '/api/ml': ['prediction:*', 'ml:*'],
  };

  const patterns: string[] = [];
  for (const [route, patternsToInvalidate] of Object.entries(invalidationMap)) {
    if (path.startsWith(route)) {
      patterns.push(...patternsToInvalidate);
    }
  }

  if (patterns.length > 0) {
    return invalidateCacheMiddleware(patterns)(req, res, next);
  }

  next();
}

/**
 * Cache warmup utility
 */
export async function warmupCache() {
  console.log('[Cache] Starting cache warmup...');

  try {
    // Warmup logic can be added here
    // For example, pre-fetch frequently accessed data

    console.log('[Cache] Cache warmup completed');
  } catch (error) {
    console.error('[Cache] Warmup error:', error);
  }
}

/**
 * Cache health check
 */
export async function cacheHealthCheck(): Promise<{
  status: 'healthy' | 'degraded' | 'unhealthy';
  redis: boolean;
  latency?: number;
  stats?: any;
}> {
  try {
    const startTime = Date.now();
    const isRedisConnected = redisCache.isRedisConnected();
    const latency = Date.now() - startTime;

    if (isRedisConnected) {
      const isPingSuccessful = await redisCache.ping();
      const stats = await redisCache.getStats();

      return {
        status: isPingSuccessful ? 'healthy' : 'degraded',
        redis: isPingSuccessful,
        latency,
        stats,
      };
    }

    return {
      status: 'degraded',
      redis: false,
      latency,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      redis: false,
    };
  }
}

/**
 * Rate limiting with cache
 */
export function rateLimitCache(
  maxRequests: number = 100,
  windowSeconds: number = 60
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const identifier = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `ratelimit:${identifier}`;

    try {
      const requests = await redisCache.increment(key, 1, {
        namespace: 'ratelimit',
        ttl: windowSeconds,
      });

      const remaining = Math.max(0, maxRequests - requests);
      const resetTime = Date.now() + windowSeconds * 1000;

      // Set rate limit headers
      res.setHeader('X-RateLimit-Limit', maxRequests);
      res.setHeader('X-RateLimit-Remaining', remaining);
      res.setHeader('X-RateLimit-Reset', resetTime);

      if (requests > maxRequests) {
        return res.status(429).json({
          error: 'Too Many Requests',
          message: `Rate limit exceeded. Try again in ${windowSeconds} seconds.`,
          retryAfter: windowSeconds,
        });
      }

      next();
    } catch (error) {
      console.error('[Cache] Rate limit error:', error);
      // Fail open - allow request if cache fails
      next();
    }
  };
}

/**
 * Cache statistics endpoint helper
 */
export async function getCacheStatistics() {
  const stats = await redisCache.getStats();
  const health = await cacheHealthCheck();

  return {
    ...stats,
    health,
    timestamp: new Date().toISOString(),
  };
}
