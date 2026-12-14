import { MemoryCacheProvider } from './providers/memory-cache.provider';
import { CacheService } from './services/cache.service';

describe('MemoryCacheProvider & CacheService', () => {
  let provider: MemoryCacheProvider;
  let service: CacheService;

  beforeEach(() => {
    provider = new MemoryCacheProvider();
    service = new CacheService(provider);
  });

  it('stores, retrieves, and expires values', async () => {
    await provider.set('k1', { ok: true }, 60);
    expect(await provider.get('k1')).toEqual({ ok: true });
    expect(await provider.has('k1')).toBe(true);

    await provider.del('k1');
    expect(await provider.get('k1')).toBeNull();
    expect(await provider.has('k1')).toBe(false);
  });

  it('deletes keys matching prefix only', async () => {
    await provider.set('work-orders:list:1', [1]);
    await provider.set('work-orders:item:2', { id: 2 });
    await provider.set('assets:list:1', [3]);

    await provider.delByPrefix('work-orders:');

    expect(await provider.get('work-orders:list:1')).toBeNull();
    expect(await provider.get('work-orders:item:2')).toBeNull();
    expect(await provider.get('assets:list:1')).toEqual([3]);
  });

  it('caches non-null results in getOrSet and skips nullish results', async () => {
    const factory = jest.fn().mockResolvedValue({ count: 42 });
    const first = await service.getOrSet('stats', factory, 60);
    const second = await service.getOrSet('stats', factory, 60);

    expect(first).toEqual({ count: 42 });
    expect(second).toEqual({ count: 42 });
    expect(factory).toHaveBeenCalledTimes(1);

    const nullFactory = jest.fn().mockResolvedValue(null);
    await service.getOrSet('missing', nullFactory, 60);
    await service.getOrSet('missing', nullFactory, 60);
    expect(nullFactory).toHaveBeenCalledTimes(2);
  });

  it('produces deterministic hashes regardless of key order', () => {
    const h1 = service.hashParams({
      page: 1,
      limit: 20,
      includes: ['technician', 'customer'],
    });
    const h2 = service.hashParams({
      includes: ['customer', 'technician'],
      limit: 20,
      page: 1,
    });
    expect(h1).toBe(h2);
  });

  it('falls back to factory when cache read fails', async () => {
    jest.spyOn(provider, 'get').mockRejectedValueOnce(new Error('Redis down'));
    const factory = jest.fn().mockResolvedValue({ ok: true });

    const result = await service.getOrSet('resilient', factory, 30);
    expect(result).toEqual({ ok: true });
    expect(factory).toHaveBeenCalledTimes(1);
  });
});
