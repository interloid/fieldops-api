import { MemoryCacheProvider } from 'src/core/cache/providers/memory-cache.provider';
import { CacheService } from 'src/core/cache/services/cache.service';
import { ServiceCasesService } from './services/service-cases.service';
import { ServiceCasesRepository } from './repositories/service-cases.repository';
import { CloudFrontSignerService } from 'src/core/storage/services/cloudfront-signer.service';

describe('ServiceCasesService', () => {
  let service: ServiceCasesService;
  let repository: jest.Mocked<Partial<ServiceCasesRepository>>;
  let cacheService: CacheService;

  beforeEach(() => {
    cacheService = new CacheService(new MemoryCacheProvider());
    repository = {
      resolveReadScope: jest.fn().mockResolvedValue({
        scope: { organizationId: 'org-1' },
        scopeKey: 'org:org-1',
      }),
      findAllPaginated: jest.fn().mockResolvedValue({
        items: [{ id: 'sc-1', attachments: [] }],
        total: 1,
      }),
      findByIdWithScope: jest.fn().mockResolvedValue({ id: 'sc-1' }),
      convert: jest.fn().mockResolvedValue({ id: 'sc-1', status: 'Converted' }),
    };

    const cloudFrontSigner = {
      signAttachments: jest.fn((x: unknown[]) => x),
    } as unknown as CloudFrontSignerService;

    service = new ServiceCasesService(
      repository as unknown as ServiceCasesRepository,
      cloudFrontSigner,
      cacheService,
    );
  });

  it('returns paginated service cases and caches subsequent reads', async () => {
    const res1 = await service.findAll('user-1', { page: 1, limit: 20 });
    const res2 = await service.findAll('user-1', { page: 1, limit: 20 });

    expect(res1.meta.total).toBe(1);
    expect(res2.data).toHaveLength(1);
    expect(repository.findAllPaginated).toHaveBeenCalledTimes(1);
  });

  it('invalidates service-cases, work-orders, and sla caches on convert', async () => {
    const delSpy = jest.spyOn(cacheService, 'delByPrefix');

    await service.convert('user-1', 'sc-1');

    expect(delSpy).toHaveBeenCalledWith(
      'service-cases:',
      'work-orders:',
      'sla:',
    );
  });
});
