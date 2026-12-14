import { ConfigService } from '@nestjs/config';

const mockRedisClient = {
  isOpen: false,
  isReady: true,
  on: jest.fn(),
  connect: jest.fn(),
  get: jest.fn(),
  set: jest.fn(),
  unlink: jest.fn(),
  exists: jest.fn(),
  scanIterator: jest.fn(),
  close: jest.fn().mockResolvedValue(undefined),
  destroy: jest.fn(),
};

const mockCreateClient = jest.fn(() => mockRedisClient);

jest.mock('redis', () => ({
  createClient: mockCreateClient,
}));

import { RedisCacheProvider } from './providers/redis-cache.provider';

describe('RedisCacheProvider', () => {
  let provider: RedisCacheProvider;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRedisClient.isOpen = true;
    mockRedisClient.isReady = true;
    mockRedisClient.connect.mockImplementation(async () => {
      await Promise.resolve();
      mockRedisClient.isOpen = true;
      mockRedisClient.isReady = true;
      return mockRedisClient;
    });

    const configService = {
      get: jest.fn((key: string) => {
        const map: Record<string, unknown> = {
          'redis.host': '127.0.0.1',
          'redis.port': 6379,
          'redis.username': 'default',
          'redis.password': 'secret',
          'redis.db': 0,
          'redis.keyPrefix': 'fieldops:',
          'redis.defaultTtlSeconds': 300,
        };
        return map[key];
      }),
    } as unknown as ConfigService;

    provider = new RedisCacheProvider(configService);
  });

  it('configures node-redis client and connects on module init', async () => {
    mockRedisClient.isOpen = false;

    await provider.onModuleInit();

    expect(mockCreateClient).toHaveBeenCalledTimes(1);
    expect(mockCreateClient.mock.calls[0]?.[0]).toMatchObject({
      username: 'default',
      password: 'secret',
      database: 0,
      socket: {
        host: '127.0.0.1',
        port: 6379,
      },
    });
    expect(mockRedisClient.connect).toHaveBeenCalledTimes(1);
  });

  it('gets and parses JSON values with key prefix', async () => {
    mockRedisClient.get.mockResolvedValueOnce(JSON.stringify({ id: 'wo-1' }));

    const result = await provider.get<{ id: string }>('work-orders:1');
    expect(mockRedisClient.get).toHaveBeenCalledWith('fieldops:work-orders:1');
    expect(result).toEqual({ id: 'wo-1' });
  });

  it('sets JSON values with EX expiration option', async () => {
    await provider.set('skills:all', ['HVAC'], 120);
    expect(mockRedisClient.set).toHaveBeenCalledWith(
      'fieldops:skills:all',
      JSON.stringify(['HVAC']),
      { expiration: { type: 'EX', value: 120 } },
    );
  });

  it('scans and unlinks keys by prefix without double prefixing', async () => {
    async function* mockScan() {
      await Promise.resolve();
      yield ['fieldops:work-orders:list:a', 'fieldops:work-orders:list:b'];
    }
    mockRedisClient.scanIterator.mockReturnValueOnce(mockScan());
    mockRedisClient.unlink.mockResolvedValueOnce(2);

    await provider.delByPrefix('work-orders:');

    expect(mockRedisClient.scanIterator).toHaveBeenCalledWith({
      MATCH: 'fieldops:work-orders:*',
      COUNT: 100,
    });
    expect(mockRedisClient.unlink).toHaveBeenCalledWith([
      'fieldops:work-orders:list:a',
      'fieldops:work-orders:list:b',
    ]);
  });

  it('degrades gracefully when Redis is not ready', async () => {
    mockRedisClient.isReady = false;
    expect(await provider.get('any')).toBeNull();
    expect(await provider.has('any')).toBe(false);
    await expect(provider.set('any', { a: 1 })).resolves.toBeUndefined();
    expect(mockRedisClient.get).not.toHaveBeenCalled();
  });

  it('closes connection on module destroy', async () => {
    await provider.onModuleDestroy();
    expect(mockRedisClient.close).toHaveBeenCalledTimes(1);
  });
});
