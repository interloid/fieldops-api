import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type RedisClientOptions } from 'redis';
import { CacheProvider } from '../interfaces/cache-provider.interface';

@Injectable()
export class RedisCacheProvider
  implements CacheProvider, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RedisCacheProvider.name);
  private readonly client: ReturnType<typeof createClient>;
  private readonly keyPrefix: string;
  private readonly defaultTtlSeconds: number;

  constructor(private readonly configService: ConfigService) {
    const url = this.configService.get<string>('redis.url');
    const host = this.configService.get<string>('redis.host') ?? '127.0.0.1';
    const port = this.configService.get<number>('redis.port') ?? 6379;
    const username = this.configService.get<string>('redis.username');
    const password = this.configService.get<string>('redis.password');
    const db = this.configService.get<number>('redis.db');
    const useTls = this.configService.get<boolean>('redis.tls') ?? false;

    this.keyPrefix =
      this.configService.get<string>('redis.keyPrefix') ?? 'fieldops:';
    this.defaultTtlSeconds =
      this.configService.get<number>('redis.defaultTtlSeconds') ?? 300;

    const baseSocket = {
      reconnectStrategy: (retries: number) => Math.min(retries * 200, 3000),
    };

    const socketOptions: RedisClientOptions['socket'] = url
      ? useTls
        ? { ...baseSocket, tls: true }
        : baseSocket
      : useTls
        ? { ...baseSocket, host, port, tls: true }
        : { ...baseSocket, host, port };

    const clientOptions: RedisClientOptions = {
      ...(url ? { url } : {}),
      ...(username ? { username } : {}),
      ...(password ? { password } : {}),
      ...(db !== undefined ? { database: db } : {}),
      socket: socketOptions,
    };

    this.client = createClient(clientOptions);

    this.client.on('error', (err: Error) => {
      this.logger.warn(`Redis cache error: ${err.message}`);
    });
  }

  async onModuleInit(): Promise<void> {
    if (this.client.isOpen) return;
    try {
      await this.client.connect();
    } catch (error) {
      this.logger.warn(
        `Redis initial connection failed (degrading gracefully): ${(error as Error).message}`,
      );
    }
  }

  private prefixKey(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  private isReady(): boolean {
    return this.client.isReady;
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.isReady()) return null;
    try {
      const raw = await this.client.get(this.prefixKey(key));
      if (raw === null) return null;
      return JSON.parse(raw) as T;
    } catch (error) {
      this.logger.warn(
        `Redis GET failed for key "${key}": ${(error as Error).message}`,
      );
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    if (!this.isReady()) return;
    try {
      const serialized = JSON.stringify(value);
      if (serialized === undefined) return;
      const ttl = ttlSeconds ?? this.defaultTtlSeconds;
      const prefixed = this.prefixKey(key);

      if (ttl > 0) {
        await this.client.set(prefixed, serialized, {
          expiration: { type: 'EX', value: Math.ceil(ttl) },
        });
      } else {
        await this.client.set(prefixed, serialized);
      }
    } catch (error) {
      this.logger.warn(
        `Redis SET failed for key "${key}": ${(error as Error).message}`,
      );
    }
  }

  async del(key: string): Promise<void> {
    if (!this.isReady()) return;
    try {
      await this.client.unlink(this.prefixKey(key));
    } catch (error) {
      this.logger.warn(
        `Redis DEL failed for key "${key}": ${(error as Error).message}`,
      );
    }
  }

  async delByPrefix(prefix: string): Promise<void> {
    if (!this.isReady()) return;
    const matchPattern = `${this.prefixKey(prefix)}*`;

    try {
      const batchPromises: Promise<number>[] = [];
      for await (const keys of this.client.scanIterator({
        MATCH: matchPattern,
        COUNT: 100,
      })) {
        if (keys.length > 0) {
          batchPromises.push(this.client.unlink(keys));
        }
      }
      if (batchPromises.length > 0) {
        await Promise.all(batchPromises);
      }
    } catch (error) {
      this.logger.warn(
        `Redis delByPrefix failed for "${prefix}": ${(error as Error).message}`,
      );
    }
  }

  async has(key: string): Promise<boolean> {
    if (!this.isReady()) return false;
    try {
      const exists = await this.client.exists(this.prefixKey(key));
      return exists > 0;
    } catch (error) {
      this.logger.warn(
        `Redis HAS failed for key "${key}": ${(error as Error).message}`,
      );
      return false;
    }
  }

  async reset(): Promise<void> {
    await this.delByPrefix('');
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.client.isOpen) return;
    try {
      await this.client.close();
    } catch {
      this.client.destroy();
    }
  }
}
