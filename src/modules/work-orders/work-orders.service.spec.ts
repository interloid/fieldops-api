import { MemoryCacheProvider } from 'src/core/cache/providers/memory-cache.provider';
import { CacheService } from 'src/core/cache/services/cache.service';
import { WorkOrdersService } from './services/work-orders.service';
import { WorkOrdersRepository } from './repositories/work-orders.repository';
import { CloudFrontSignerService } from 'src/core/storage/services/cloudfront-signer.service';

describe('WorkOrdersService', () => {
  let service: WorkOrdersService;
  let repository: jest.Mocked<Partial<WorkOrdersRepository>>;
  let cloudFrontSigner: jest.Mocked<Partial<CloudFrontSignerService>>;
  let cacheService: CacheService;

  beforeEach(() => {
    cacheService = new CacheService(new MemoryCacheProvider());
    repository = {
      resolveReadScope: jest.fn().mockResolvedValue({
        scope: { organizationId: 'org-1' },
        scopeKey: 'org:org-1',
      }),
      findAllPaginated: jest.fn().mockResolvedValue({
        items: [
          {
            id: 'wo-1',
            attachments: [{ id: 'att-1', key: 'work-orders/org-1/a.png' }],
          },
        ],
        total: 1,
      }),
      findByIdWithScope: jest.fn().mockResolvedValue({ id: 'wo-1' }),
      create: jest.fn().mockResolvedValue({ id: 'wo-2' }),
      setStatus: jest
        .fn()
        .mockResolvedValue({ id: 'wo-1', status: 'Completed' }),
    };
    cloudFrontSigner = {
      signAttachments: jest.fn((atts) =>
        atts.map((a) => ({ ...a, signedUrl: `https://cdn/${a.key}` })),
      ),
      getSignedUrl: jest.fn((k) => `https://cdn/${k}`),
    };

    service = new WorkOrdersService(
      repository as unknown as WorkOrdersRepository,
      cloudFrontSigner as unknown as CloudFrontSignerService,
      cacheService,
    );
  });

  it('paginates results, caches DB payload, and signs attachments fresh on cache hit', async () => {
    const first = await service.findAll('user-1', { page: 1, limit: 10 }, [
      'attachments',
    ]);
    const second = await service.findAll('user-1', { page: 1, limit: 10 }, [
      'attachments',
    ]);

    expect(first.meta).toEqual({
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
    const firstAttachments = first.data[0].attachments as Array<{
      signedUrl: string;
    }>;
    const secondAttachments = second.data[0].attachments as Array<{
      signedUrl: string;
    }>;
    expect(firstAttachments[0].signedUrl).toBe(
      'https://cdn/work-orders/org-1/a.png',
    );
    expect(secondAttachments[0].signedUrl).toBe(
      'https://cdn/work-orders/org-1/a.png',
    );
    expect(repository.findAllPaginated).toHaveBeenCalledTimes(1);
    expect(cloudFrontSigner.signAttachments).toHaveBeenCalledTimes(2);
  });

  it('invalidates work-orders and sla caches on mutations', async () => {
    const delSpy = jest.spyOn(cacheService, 'delByPrefix');

    await service.create('user-1', {
      priority: 'High',
      status: 'Open',
      due: '2026-12-01',
    });

    expect(delSpy).toHaveBeenCalledWith('work-orders:', 'sla:');
  });
});
