import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { CACHE_PROVIDER } from '../constants/cache.constants';
import type { CacheProvider } from '../interfaces/cache-provider.interface';

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);

  constructor(
    @Inject(CACHE_PROVIDER) private readonly cacheProvider: CacheProvider,
  ) {}

  get<T>(key: string): Promise<T | null> {
    return this.cacheProvider.get<T>(key);
  }

  set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    return this.cacheProvider.set(key, value, ttlSeconds);
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await Promise.all(keys.map((key) => this.cacheProvider.del(key)));
  }

  async delByPrefix(...prefixes: string[]): Promise<void> {
    if (prefixes.length === 0) return;
    await Promise.all(
      prefixes.map((prefix) => this.cacheProvider.delByPrefix(prefix)),
    );
  }

  has(key: string): Promise<boolean> {
    return this.cacheProvider.has(key);
  }

  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    ttlSeconds?: number,
  ): Promise<T> {
    try {
      const cached = await this.cacheProvider.get<T>(key);
      if (cached !== null) {
        return cached;
      }
    } catch (error) {
      this.logger.warn(
        `Cache read failed for "${key}", falling back to source: ${(error as Error).message}`,
      );
    }

    const value = await factory();

    if (value !== null && value !== undefined) {
      try {
        await this.cacheProvider.set(key, value, ttlSeconds);
      } catch (error) {
        this.logger.warn(
          `Cache write failed for "${key}": ${(error as Error).message}`,
        );
      }
    }

    return value;
  }

  buildKey(...parts: (string | number | boolean | undefined | null)[]): string {
    return parts
      .filter((p) => p !== undefined && p !== null && p !== '')
      .map((p) => String(p))
      .join(':');
  }

  hashParams(params: Record<string, unknown>): string {
    const sorted = Object.keys(params)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        const val = params[key];
        if (val !== undefined && val !== null && val !== '') {
          acc[key] = Array.isArray(val) ? [...(val as unknown[])].sort() : val;
        }
        return acc;
      }, {});

    return createHash('sha1')
      .update(JSON.stringify(sorted))
      .digest('hex')
      .slice(0, 16);
  }
}
