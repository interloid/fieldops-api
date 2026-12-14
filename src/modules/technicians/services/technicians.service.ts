import { Injectable, NotFoundException } from '@nestjs/common';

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
  TechniciansRepository,
  type TechnicianActor,
} from '../repositories/technicians.repository';
import { TechnicianResponse } from '../responses/technician.response';
import { CreateTechnicianDto } from '../dto/create-technician.dto';
import { UpdateTechnicianDto } from '../dto/update-technician.dto';
import { TECHNICIAN_MESSAGES } from '../constants/technician.constants';

@Injectable()
export class TechniciansService {
  constructor(
    private readonly techniciansRepository: TechniciansRepository,
    private readonly cacheService: CacheService,
  ) {}

  private async invalidateCaches() {
    await this.cacheService.delByPrefix(
      CACHE_PREFIX.TECHNICIANS,
      CACHE_PREFIX.SKILLS,
      CACHE_PREFIX.USERS,
      CACHE_PREFIX.AUTH_USER,
      CACHE_PREFIX.WORK_ORDERS,
    );
  }

  async findAll(
    userId: string,
    query?: PaginationParams,
  ): Promise<PaginatedResult<TechnicianResponse>> {
    const scope = await this.techniciansRepository.resolveVisibleOrgIds(userId);
    const scopeKey = scope === 'all' ? 'all' : scope.slice().sort().join(',');
    const { page, limit, skip, take, search } = normalizePagination(query);
    const hash = this.cacheService.hashParams({ page, limit, search });
    const cacheKey = `${CACHE_PREFIX.TECHNICIANS}list:${scopeKey}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.techniciansRepository.findAllPaginated(scope, {
          skip,
          take,
          search,
        }),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(items, total, page, limit);
  }

  async findById(userId: string, id: string): Promise<TechnicianResponse> {
    const organizationId =
      await this.techniciansRepository.resolveOrganizationId(userId);
    const cacheKey = `${CACHE_PREFIX.TECHNICIANS}item:${organizationId}:${id}`;

    const technician = await this.cacheService.getOrSet(
      cacheKey,
      () => this.techniciansRepository.findByIdInOrg(organizationId, id),
      CACHE_TTL.DETAIL_DEFAULT,
    );

    if (!technician) {
      throw new NotFoundException(TECHNICIAN_MESSAGES.NOT_FOUND);
    }

    return technician;
  }

  async findDetail(userId: string, id: string) {
    const organizationId =
      await this.techniciansRepository.resolveOrganizationId(userId);
    const cacheKey = `${CACHE_PREFIX.TECHNICIANS}detail:${organizationId}:${id}`;

    const detail = await this.cacheService.getOrSet(
      cacheKey,
      () => this.techniciansRepository.findDetailInOrg(organizationId, id),
      CACHE_TTL.DETAIL_DEFAULT,
    );

    if (!detail) {
      throw new NotFoundException(TECHNICIAN_MESSAGES.NOT_FOUND);
    }

    return detail;
  }

  async create(
    userId: string,
    dto: CreateTechnicianDto,
    actor?: TechnicianActor,
  ) {
    const created = await this.techniciansRepository.create(userId, dto, actor);
    await this.invalidateCaches();
    return created;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateTechnicianDto,
    actor?: TechnicianActor,
  ): Promise<TechnicianResponse> {
    await this.findById(userId, id);

    const updated = await this.techniciansRepository.update(id, dto, actor);
    await this.invalidateCaches();
    return updated;
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findById(userId, id);

    await this.techniciansRepository.delete(id);
    await this.invalidateCaches();
  }
}
