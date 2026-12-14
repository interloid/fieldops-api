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
import { PartsRepository } from '../repositories/parts.repository';
import { PartResponse } from '../responses/part.response';
import { CreatePartDto } from '../dto/create-part.dto';
import { UpdatePartDto } from '../dto/update-part.dto';
import { AdjustQuantityDto } from '../dto/adjust-quantity.dto';
import { PART_MESSAGES } from '../constants/part.constants';

@Injectable()
export class PartsService {
  constructor(
    private readonly partsRepository: PartsRepository,
    private readonly cacheService: CacheService,
  ) {}

  private async invalidateOrgCache(organizationId: string) {
    await this.cacheService.delByPrefix(
      `${CACHE_PREFIX.PARTS}list:${organizationId}:`,
      `${CACHE_PREFIX.PARTS}item:${organizationId}:`,
    );
  }

  async findAll(
    userId: string,
    query?: PaginationParams,
  ): Promise<PaginatedResult<PartResponse>> {
    const organizationId =
      await this.partsRepository.resolveOrganizationId(userId);
    const { page, limit, skip, take, search } = normalizePagination(query);
    const hash = this.cacheService.hashParams({ page, limit, search });
    const cacheKey = `${CACHE_PREFIX.PARTS}list:${organizationId}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.partsRepository.findAllPaginated(organizationId, {
          skip,
          take,
          search,
        }),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(items, total, page, limit);
  }

  async findById(userId: string, id: string): Promise<PartResponse> {
    const organizationId =
      await this.partsRepository.resolveOrganizationId(userId);
    const cacheKey = `${CACHE_PREFIX.PARTS}item:${organizationId}:${id}`;

    const part = await this.cacheService.getOrSet(
      cacheKey,
      () => this.partsRepository.findByIdInOrg(organizationId, id),
      CACHE_TTL.DETAIL_DEFAULT,
    );

    if (!part) {
      throw new NotFoundException(PART_MESSAGES.NOT_FOUND);
    }

    return part;
  }

  async create(userId: string, dto: CreatePartDto) {
    const organizationId =
      await this.partsRepository.resolveOrganizationId(userId);
    const created = await this.partsRepository.createInOrg(organizationId, dto);
    await this.invalidateOrgCache(organizationId);
    return created;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdatePartDto,
  ): Promise<PartResponse> {
    const organizationId =
      await this.partsRepository.resolveOrganizationId(userId);
    await this.findById(userId, id);

    const updated = await this.partsRepository.update(id, dto);
    await this.invalidateOrgCache(organizationId);
    return updated;
  }

  async adjustQuantity(
    userId: string,
    id: string,
    dto: AdjustQuantityDto,
  ): Promise<PartResponse> {
    const organizationId =
      await this.partsRepository.resolveOrganizationId(userId);
    const part = await this.findById(userId, id);

    const quantity = Math.max(0, part.quantity + dto.delta);

    const updated = await this.partsRepository.updateQuantity(id, quantity);
    await this.invalidateOrgCache(organizationId);
    return updated;
  }

  async delete(userId: string, id: string): Promise<void> {
    const organizationId =
      await this.partsRepository.resolveOrganizationId(userId);
    await this.findById(userId, id);

    await this.partsRepository.delete(id);
    await this.invalidateOrgCache(organizationId);
  }
}
