import { Global, Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CACHE_PROVIDER } from './constants/cache.constants';
import { MemoryCacheProvider } from './providers/memory-cache.provider';
import { RedisCacheProvider } from './providers/redis-cache.provider';
import { CacheService } from './services/cache.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: CACHE_PROVIDER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const logger = new Logger('CacheModule');
        const driver = configService.get<string>('redis.cacheDriver');
        const hasRedisConfig = Boolean(
          configService.get<string>('redis.url') ||
          configService.get<string>('redis.host'),
        );

        const useRedis =
          driver === 'redis' || (driver !== 'memory' && hasRedisConfig);

        if (useRedis) {
          logger.log('Initializing RedisCacheProvider');
          return new RedisCacheProvider(configService);
        }

        logger.log('Redis not configured; falling back to MemoryCacheProvider');
        return new MemoryCacheProvider();
      },
    },
    CacheService,
  ],
  exports: [CACHE_PROVIDER, CacheService],
})
export class CacheModule {}
