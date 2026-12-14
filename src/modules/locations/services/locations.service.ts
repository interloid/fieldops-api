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
import { LocationsRepository } from '../repositories/locations.repository';
import { LocationResponse } from '../responses/location.response';
import { CreateLocationDto } from '../dto/create-location.dto';
import { UpdateLocationDto } from '../dto/update-location.dto';
import { LOCATION_MESSAGES } from '../constants/location.constants';

@Injectable()
export class LocationsService {
  constructor(
    private readonly locationsRepository: LocationsRepository,
    private readonly cacheService: CacheService,
  ) {}

  private async invalidateCaches() {
    await this.cacheService.delByPrefix(
      CACHE_PREFIX.LOCATIONS,
      CACHE_PREFIX.CUSTOMERS,
      CACHE_PREFIX.ORGANIZATIONS,
      CACHE_PREFIX.ASSETS,
      CACHE_PREFIX.WORK_ORDERS,
    );
  }

  async findAll(
    userId: string,
    query?: PaginationParams,
  ): Promise<PaginatedResult<LocationResponse>> {
    const organizationId =
      await this.locationsRepository.resolveOrganizationId(userId);
    const { page, limit, skip, take, search } = normalizePagination(query);
    const hash = this.cacheService.hashParams({ page, limit, search });
    const cacheKey = `${CACHE_PREFIX.LOCATIONS}list:${organizationId}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.locationsRepository.findAllPaginated(organizationId, {
          skip,
          take,
          search,
        }),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(items, total, page, limit);
  }

  async findById(userId: string, id: string): Promise<LocationResponse> {
    const organizationId =
      await this.locationsRepository.resolveOrganizationId(userId);
    const cacheKey = `${CACHE_PREFIX.LOCATIONS}item:${organizationId}:${id}`;

    const location = await this.cacheService.getOrSet(
      cacheKey,
      () => this.locationsRepository.findByIdInOrg(organizationId, id),
      CACHE_TTL.DETAIL_DEFAULT,
    );

    if (!location) {
      throw new NotFoundException(LOCATION_MESSAGES.NOT_FOUND);
    }

    return location;
  }

  async create(
    userId: string,
    dto: CreateLocationDto,
  ): Promise<LocationResponse> {
    const created = await this.locationsRepository.create(userId, dto);
    await this.invalidateCaches();
    return created;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateLocationDto,
  ): Promise<LocationResponse> {
    const existing = await this.findById(userId, id);

    const updated = await this.locationsRepository.update(
      id,
      dto,
      existing.organizationId,
    );
    await this.invalidateCaches();
    return updated;
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findById(userId, id);

    await this.locationsRepository.delete(id);
    await this.invalidateCaches();
  }
}
