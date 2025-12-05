/**
 * Redis Caching Service
 *
 * Provides caching layer for:
 * - Patient data
 * - ML predictions
 * - Session storage
 * - Real-time data
 *
 * Features:
 * - Connection pooling
 * - Automatic retry
 * - Cache invalidation strategies
 * - TTL management
 * - Fallback to memory cache
 */

import { createClient, RedisClientType } from "redis";

interface CacheOptions {
  ttl?: number; // Time to live in seconds
  namespace?: string;
}

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

/**
 * In-memory cache fallback
 */
class MemoryCache {
  private cache: Map<string, CacheEntry<any>> = new Map();
  private maxSize = 1000; // Maximum number of entries

  set<T>(key: string, value: T, ttl: number = 3600): void {
    // Enforce size limit
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
      }
    }

    this.cache.set(key, {
      data: value,
      timestamp: Date.now(),
      ttl: ttl * 1000, // Convert to milliseconds
    });
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    // Check if expired
    const now = Date.now();
    if (now - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.data as T;
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  keys(pattern: string): string[] {
    const regex = new RegExp(pattern.replace("*", ".*"));
    return Array.from(this.cache.keys()).filter((key) => regex.test(key));
  }

  size(): number {
    return this.cache.size;
  }
}

/**
 * Redis Cache Manager
 */
export class RedisCacheService {
  private client: RedisClientType | null = null;
  private memoryCache: MemoryCache;
  private isConnected: boolean = false;
  private connectionAttempts: number = 0;
  private maxConnectionAttempts: number = 3;
  private reconnectDelay: number = 5000; // 5 seconds
  private defaultTTL: number = 3600; // 1 hour

  constructor() {
    this.memoryCache = new MemoryCache();
    this.initialize();
  }

  /**
   * Initialize Redis connection
   */
  private async initialize(): Promise<void> {
    const redisUrl = process.env.REDIS_URL;

    if (!redisUrl) {
      console.warn("Redis URL not configured. Using memory cache fallback.");
      return;
    }

    try {
      this.client = createClient({
        url: redisUrl,
        socket: {
          reconnectStrategy: (retries: number) => {
            if (retries > this.maxConnectionAttempts) {
              console.error("Redis max reconnection attempts reached. Using memory cache.");
              return false;
            }
            return Math.min(retries * 1000, this.reconnectDelay);
          },
        },
      });

      // Event handlers
      this.client.on("error", (error: Error) => {
        console.error("Redis connection error:", error);
        this.isConnected = false;
      });

      this.client.on("connect", () => {
        console.log("Redis client connected");
        this.connectionAttempts = 0;
      });

      this.client.on("ready", () => {
        console.log("✓ Redis cache ready");
        this.isConnected = true;
      });

      this.client.on("end", () => {
        console.log("Redis connection closed");
        this.isConnected = false;
      });

      this.client.on("reconnecting", () => {
        this.connectionAttempts++;
        console.log(
          `Redis reconnecting (attempt ${this.connectionAttempts}/${this.maxConnectionAttempts})`
        );
      });

      // Connect to Redis
      await this.client.connect();
    } catch (error) {
      console.error("Failed to initialize Redis:", error);
      this.isConnected = false;
    }
  }

  /**
   * Check if Redis is connected
   */
  isRedisConnected(): boolean {
    return this.isConnected && this.client !== null;
  }

  /**
   * Build cache key with namespace
   */
  private buildKey(key: string, namespace?: string): string {
    const prefix = namespace || "pdp"; // Patient Deterioration Predictor
    return `${prefix}:${key}`;
  }

  /**
   * Set value in cache
   */
  async set<T>(key: string, value: T, options?: CacheOptions): Promise<boolean> {
    const cacheKey = this.buildKey(key, options?.namespace);
    const ttl = options?.ttl || this.defaultTTL;

    try {
      if (this.isRedisConnected() && this.client) {
        const serialized = JSON.stringify(value);
        await this.client.setEx(cacheKey, ttl, serialized);
        return true;
      }
    } catch (error) {
      console.error("Redis set error:", error);
    }

    // Fallback to memory cache
    this.memoryCache.set(cacheKey, value, ttl);
    return true;
  }

  /**
   * Get value from cache
   */
  async get<T>(key: string, options?: CacheOptions): Promise<T | null> {
    const cacheKey = this.buildKey(key, options?.namespace);

    try {
      if (this.isRedisConnected() && this.client) {
        const cached = await this.client.get(cacheKey);
        if (cached) {
          return JSON.parse(cached) as T;
        }
      }
    } catch (error) {
      console.error("Redis get error:", error);
    }

    // Fallback to memory cache
    return this.memoryCache.get<T>(cacheKey);
  }

  /**
   * Delete value from cache
   */
  async delete(key: string, options?: CacheOptions): Promise<boolean> {
    const cacheKey = this.buildKey(key, options?.namespace);

    try {
      if (this.isRedisConnected() && this.client) {
        await this.client.del(cacheKey);
      }
    } catch (error) {
      console.error("Redis delete error:", error);
    }

    // Also delete from memory cache
    return this.memoryCache.delete(cacheKey);
  }

  /**
   * Check if key exists
   */
  async exists(key: string, options?: CacheOptions): Promise<boolean> {
    const cacheKey = this.buildKey(key, options?.namespace);

    try {
      if (this.isRedisConnected() && this.client) {
        const exists = await this.client.exists(cacheKey);
        return exists === 1;
      }
    } catch (error) {
      console.error("Redis exists error:", error);
    }

    // Check memory cache
    return this.memoryCache.get(cacheKey) !== null;
  }

  /**
   * Get or set cache value (cache-aside pattern)
   */
  async getOrSet<T>(key: string, fetcher: () => Promise<T>, options?: CacheOptions): Promise<T> {
    // Try to get from cache
    const cached = await this.get<T>(key, options);
    if (cached !== null) {
      return cached;
    }

    // Fetch data
    const data = await fetcher();

    // Store in cache
    await this.set(key, data, options);

    return data;
  }

  /**
   * Invalidate cache by pattern
   */
  async invalidatePattern(pattern: string, options?: CacheOptions): Promise<number> {
    const cachePattern = this.buildKey(pattern, options?.namespace);
    let deletedCount = 0;

    try {
      if (this.isRedisConnected() && this.client) {
        const keys = await this.client.keys(cachePattern);
        if (keys.length > 0) {
          deletedCount = await this.client.del(keys);
        }
      }
    } catch (error) {
      console.error("Redis invalidate pattern error:", error);
    }

    // Also clear from memory cache
    const memoryKeys = this.memoryCache.keys(cachePattern);
    memoryKeys.forEach((key) => this.memoryCache.delete(key));
    deletedCount += memoryKeys.length;

    return deletedCount;
  }

  /**
   * Set multiple values (batch operation)
   */
  async setMany<T extends Record<string, any>>(
    entries: Array<{ key: string; value: any; ttl?: number }>,
    options?: CacheOptions
  ): Promise<boolean> {
    try {
      if (this.isRedisConnected() && this.client) {
        const pipeline = this.client.multi();

        entries.forEach(({ key, value, ttl }) => {
          const cacheKey = this.buildKey(key, options?.namespace);
          const cacheTTL = ttl || options?.ttl || this.defaultTTL;
          pipeline.setEx(cacheKey, cacheTTL, JSON.stringify(value));
        });

        await pipeline.exec();
        return true;
      }
    } catch (error) {
      console.error("Redis setMany error:", error);
    }

    // Fallback to memory cache
    entries.forEach(({ key, value, ttl }) => {
      const cacheKey = this.buildKey(key, options?.namespace);
      const cacheTTL = ttl || options?.ttl || this.defaultTTL;
      this.memoryCache.set(cacheKey, value, cacheTTL);
    });

    return true;
  }

  /**
   * Get multiple values (batch operation)
   */
  async getMany<T>(keys: string[], options?: CacheOptions): Promise<(T | null)[]> {
    const cacheKeys = keys.map((key) => this.buildKey(key, options?.namespace));

    try {
      if (this.isRedisConnected() && this.client) {
        const values = await this.client.mGet(cacheKeys);
        return values.map((val: string | null) => (val ? (JSON.parse(val) as T) : null));
      }
    } catch (error) {
      console.error("Redis getMany error:", error);
    }

    // Fallback to memory cache
    return cacheKeys.map((key) => this.memoryCache.get<T>(key));
  }

  /**
   * Increment counter
   */
  async increment(key: string, amount: number = 1, options?: CacheOptions): Promise<number> {
    const cacheKey = this.buildKey(key, options?.namespace);

    try {
      if (this.isRedisConnected() && this.client) {
        const value = await this.client.incrBy(cacheKey, amount);

        // Set TTL if provided
        if (options?.ttl) {
          await this.client.expire(cacheKey, options.ttl);
        }

        return value;
      }
    } catch (error) {
      console.error("Redis increment error:", error);
    }

    // Memory cache fallback
    const current = this.memoryCache.get<number>(cacheKey) || 0;
    const newValue = current + amount;
    this.memoryCache.set(cacheKey, newValue, options?.ttl || this.defaultTTL);
    return newValue;
  }

  /**
   * Set expiration time
   */
  async expire(key: string, seconds: number, options?: CacheOptions): Promise<boolean> {
    const cacheKey = this.buildKey(key, options?.namespace);

    try {
      if (this.isRedisConnected() && this.client) {
        return await this.client.expire(cacheKey, seconds);
      }
    } catch (error) {
      console.error("Redis expire error:", error);
    }

    return false;
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{
    redisConnected: boolean;
    memoryCacheSize: number;
    totalKeys?: number;
  }> {
    const stats = {
      redisConnected: this.isRedisConnected(),
      memoryCacheSize: this.memoryCache.size(),
      totalKeys: undefined as number | undefined,
    };

    try {
      if (this.isRedisConnected() && this.client) {
        const info = await this.client.info("stats");
        const keysMatch = info.match(/keys=(\d+)/);
        if (keysMatch) {
          stats.totalKeys = parseInt(keysMatch[1], 10);
        }
      }
    } catch (error) {
      console.error("Redis stats error:", error);
    }

    return stats;
  }

  /**
   * Clear all cache
   */
  async clear(options?: { namespace?: string }): Promise<void> {
    try {
      if (this.isRedisConnected() && this.client) {
        const pattern = this.buildKey("*", options?.namespace);
        const keys = await this.client.keys(pattern);
        if (keys.length > 0) {
          await this.client.del(keys);
        }
      }
    } catch (error) {
      console.error("Redis clear error:", error);
    }

    // Clear memory cache
    this.memoryCache.clear();
  }

  /**
   * Close Redis connection
   */
  async close(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.isConnected = false;
      console.log("Redis connection closed");
    }
  }

  /**
   * Ping Redis server
   */
  async ping(): Promise<boolean> {
    try {
      if (this.isRedisConnected() && this.client) {
        const response = await this.client.ping();
        return response === "PONG";
      }
    } catch (error) {
      console.error("Redis ping error:", error);
    }
    return false;
  }
}

// Namespace-specific cache helpers
export class PatientCache {
  constructor(private cache: RedisCacheService) {}

  async getPatient(patientId: string) {
    return this.cache.get(`patient:${patientId}`, { namespace: "patients", ttl: 300 });
  }

  async setPatient(patientId: string, data: any) {
    return this.cache.set(`patient:${patientId}`, data, { namespace: "patients", ttl: 300 });
  }

  async invalidatePatient(patientId: string) {
    return this.cache.delete(`patient:${patientId}`, { namespace: "patients" });
  }

  async getVitalsHistory(patientId: string) {
    return this.cache.get(`vitals:${patientId}`, { namespace: "patients", ttl: 60 });
  }

  async setVitalsHistory(patientId: string, data: any) {
    return this.cache.set(`vitals:${patientId}`, data, { namespace: "patients", ttl: 60 });
  }
}

export class MLCache {
  constructor(private cache: RedisCacheService) {}

  async getPrediction(patientId: string) {
    return this.cache.get(`prediction:${patientId}`, { namespace: "ml", ttl: 600 });
  }

  async setPrediction(patientId: string, data: any) {
    return this.cache.set(`prediction:${patientId}`, data, { namespace: "ml", ttl: 600 });
  }

  async getSepsisAssessment(patientId: string) {
    return this.cache.get(`sepsis:${patientId}`, { namespace: "ml", ttl: 300 });
  }

  async setSepsisAssessment(patientId: string, data: any) {
    return this.cache.set(`sepsis:${patientId}`, data, { namespace: "ml", ttl: 300 });
  }

  async invalidatePatientPredictions(patientId: string) {
    return this.cache.invalidatePattern(`*:${patientId}`, { namespace: "ml" });
  }
}

// Export singleton instances
export const redisCache = new RedisCacheService();
export const patientCache = new PatientCache(redisCache);
export const mlCache = new MLCache(redisCache);
