import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  buildPaginatedResult,
  normalizePagination,
  type PaginatedResult,
  type PaginationParams,
} from 'src/common/pagination/pagination.util';
import { CacheService } from 'src/core/cache/services/cache.service';
import {
  CACHE_PREFIX,
  CACHE_TTL,
} from 'src/core/cache/constants/cache-keys.constants';
import {
  ServiceCasesRepository,
  type CaseActor,
} from '../repositories/service-cases.repository';
import { ServiceCaseResponse } from '../responses/service-case.response';
import { CreateCaseDto } from '../dto/create-case.dto';
import { UpdateCaseDto } from '../dto/update-case.dto';
import { SetStatusDto } from '../dto/set-status.dto';
import { SERVICE_CASE_MESSAGES } from '../constants/service-case.constants';
import { CloudFrontSignerService } from 'src/core/storage/services/cloudfront-signer.service';

@Injectable()
export class ServiceCasesService {
  constructor(
    private readonly serviceCasesRepository: ServiceCasesRepository,
    private readonly cloudFrontSigner: CloudFrontSignerService,
    private readonly cacheService: CacheService,
  ) {}

  private signCase<T extends { attachments?: any[] }>(sc: T): T {
    if (!sc.attachments?.length) return sc;
    return {
      ...sc,
      attachments: this.cloudFrontSigner.signAttachments(sc.attachments),
    };
  }

  private async invalidateCaches(includeWorkOrders = false) {
    if (includeWorkOrders) {
      await this.cacheService.delByPrefix(
        CACHE_PREFIX.SERVICE_CASES,
        CACHE_PREFIX.WORK_ORDERS,
        CACHE_PREFIX.SLA,
      );
      return;
    }
    await this.cacheService.delByPrefix(CACHE_PREFIX.SERVICE_CASES);
  }

  async findAll(
    userId: string,
    query?: PaginationParams,
    includes?: string[],
  ): Promise<PaginatedResult<ServiceCaseResponse>> {
    const { scope, scopeKey } =
      await this.serviceCasesRepository.resolveReadScope(userId);
    const { page, limit, skip, take, search } = normalizePagination(query);
    const hash = this.cacheService.hashParams({
      page,
      limit,
      search,
      includes: includes ?? [],
    });
    const cacheKey = `${CACHE_PREFIX.SERVICE_CASES}list:${scopeKey}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.serviceCasesRepository.findAllPaginated(
          scope,
          { skip, take, search },
          includes,
        ),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(
      items.map((c) => this.signCase(c) as unknown as ServiceCaseResponse),
      total,
      page,
      limit,
    );
  }

  async findById(
    userId: string,
    id: string,
    includes?: string[],
  ): Promise<ServiceCaseResponse> {
    const { scope, scopeKey } =
      await this.serviceCasesRepository.resolveReadScope(userId);
    const hash = this.cacheService.hashParams({ includes: includes ?? [] });
    const cacheKey = `${CACHE_PREFIX.SERVICE_CASES}item:${scopeKey}:${id}:${hash}`;

    const serviceCase = await this.cacheService.getOrSet(
      cacheKey,
      () => this.serviceCasesRepository.findByIdWithScope(scope, id, includes),
      CACHE_TTL.DETAIL_DEFAULT,
    );

    if (!serviceCase) {
      throw new NotFoundException(SERVICE_CASE_MESSAGES.NOT_FOUND);
    }

    return this.signCase(serviceCase as any);
  }

  async findDetail(userId: string, id: string) {
    const { scope, scopeKey } =
      await this.serviceCasesRepository.resolveReadScope(userId);
    const cacheKey = `${CACHE_PREFIX.SERVICE_CASES}detail:${scopeKey}:${id}`;

    const detail = await this.cacheService.getOrSet(
      cacheKey,
      () => this.serviceCasesRepository.findDetailWithScope(scope, id),
      CACHE_TTL.DETAIL_DEFAULT,
    );
    if (!detail) {
      throw new NotFoundException(SERVICE_CASE_MESSAGES.NOT_FOUND);
    }
    return this.signCase(detail);
  }

  async create(userId: string, dto: CreateCaseDto, actor?: CaseActor) {
    const created = await this.serviceCasesRepository.create(
      userId,
      { ...dto, status: dto.status ?? 'New' },
      actor,
    );
    await this.invalidateCaches();
    return created;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateCaseDto,
    actor?: CaseActor,
  ): Promise<ServiceCaseResponse> {
    await this.findById(userId, id);

    const updated = await this.serviceCasesRepository.update(id, dto, actor);
    await this.invalidateCaches();
    return updated;
  }

  async setStatus(
    userId: string,
    id: string,
    dto: SetStatusDto,
    actor?: CaseActor,
  ): Promise<ServiceCaseResponse> {
    await this.findById(userId, id);

    const updated = await this.serviceCasesRepository.updateStatus(
      id,
      dto.status,
      actor,
    );
    await this.invalidateCaches();
    return updated;
  }

  async convert(userId: string, id: string) {
    await this.findById(userId, id);

    const converted = await this.serviceCasesRepository.convert(userId, id);
    await this.invalidateCaches(true);
    return converted;
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findById(userId, id);

    await this.serviceCasesRepository.delete(id);
    await this.invalidateCaches();
  }

  async findAvailable(
    userId: string,
    query?: PaginationParams,
    includes?: string[],
  ): Promise<PaginatedResult<ServiceCaseResponse>> {
    const org = await this.serviceCasesRepository.resolveOrgProfile(userId);
    const { page, limit, skip, take, search } = normalizePagination(query);
    const hash = this.cacheService.hashParams({
      page,
      limit,
      search,
      includes: includes ?? [],
    });
    const cacheKey = `${CACHE_PREFIX.SERVICE_CASES}available:${org.id}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.serviceCasesRepository.findAvailablePaginated(
          org,
          { skip, take, search },
          includes,
        ),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(
      items.map((c) => this.signCase(c) as unknown as ServiceCaseResponse),
      total,
      page,
      limit,
    );
  }

  async findAssigned(
    userId: string,
    query?: PaginationParams,
    includes?: string[],
  ): Promise<PaginatedResult<ServiceCaseResponse>> {
    const org = await this.serviceCasesRepository.resolveOrgProfile(userId);
    const { page, limit, skip, take, search } = normalizePagination(query);
    const hash = this.cacheService.hashParams({
      page,
      limit,
      search,
      includes: includes ?? [],
    });
    const cacheKey = `${CACHE_PREFIX.SERVICE_CASES}assigned:${org.id}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.serviceCasesRepository.findAssignedPaginated(
          org.id,
          { skip, take, search },
          includes,
        ),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(
      items.map((c) => this.signCase(c) as unknown as ServiceCaseResponse),
      total,
      page,
      limit,
    );
  }

  async expressInterest(userId: string, id: string, actor?: CaseActor) {
    const updated = await this.serviceCasesRepository.addInterest(
      userId,
      id,
      actor,
    );
    await this.invalidateCaches();
    return updated;
  }

  async assignOperator(
    userId: string,
    id: string,
    operatorOrgId: string,
    actor?: CaseActor,
  ) {
    await this.assertPlatform(userId);
    const updated = await this.serviceCasesRepository.assignOperator(
      id,
      operatorOrgId,
      actor,
    );
    await this.invalidateCaches(true);
    return updated;
  }

  async interestedOperators(userId: string, id: string) {
    await this.assertPlatform(userId);
    const cacheKey = `${CACHE_PREFIX.SERVICE_CASES}interested-ops:${id}`;
    return this.cacheService.getOrSet(
      cacheKey,
      () => this.serviceCasesRepository.interestedOperators(id),
      CACHE_TTL.DETAIL_DEFAULT,
    );
  }

  async assignableOperators(userId: string, id: string) {
    await this.assertPlatform(userId);
    const cacheKey = `${CACHE_PREFIX.SERVICE_CASES}assignable-ops:${id}`;
    return this.cacheService.getOrSet(
      cacheKey,
      () => this.serviceCasesRepository.assignableOperators(id),
      CACHE_TTL.DETAIL_DEFAULT,
    );
  }

  private async assertPlatform(userId: string) {
    const isPlatform = await this.serviceCasesRepository.isPlatform(userId);
    if (!isPlatform) {
      throw new ForbiddenException(
        'Only platform dispatch can manage operator assignment.',
      );
    }
  }
}
