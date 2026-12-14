import { Injectable, NotFoundException } from '@nestjs/common';

import {
  buildPaginatedResult,
  normalizePagination,
  type PaginationParams,
} from 'src/common/pagination/pagination.util';
import { CacheService } from 'src/core/cache/services/cache.service';
import {
  CACHE_PREFIX,
  CACHE_TTL,
} from 'src/core/cache/constants/cache-keys.constants';
import { OperatorsRepository } from '../repositories/operators.repository';
import { CreateOperatorDto } from '../dto/create-operator.dto';
import { UpdateOperatorDto } from '../dto/update-operator.dto';
import { CreateServiceAreaDto } from '../dto/create-service-area.dto';
import { OPERATOR_MESSAGES } from '../constants/operator.constants';

@Injectable()
export class OperatorsService {
  constructor(
    private readonly operatorsRepository: OperatorsRepository,
    private readonly cacheService: CacheService,
  ) {}

  private async invalidateOrgCache(organizationId: string) {
    await this.cacheService.delByPrefix(
      `${CACHE_PREFIX.OPERATORS}list:${organizationId}:`,
      `${CACHE_PREFIX.OPERATORS}item:${organizationId}:`,
      CACHE_PREFIX.WORK_ORDERS,
      CACHE_PREFIX.SERVICE_CASES,
    );
  }

  async findAll(userId: string, query?: PaginationParams) {
    const organizationId =
      await this.operatorsRepository.resolveOrganizationId(userId);
    const { page, limit, skip, take, search } = normalizePagination(query);
    const hash = this.cacheService.hashParams({ page, limit, search });
    const cacheKey = `${CACHE_PREFIX.OPERATORS}list:${organizationId}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.operatorsRepository.findAllPaginated(organizationId, {
          skip,
          take,
          search,
        }),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(items, total, page, limit);
  }

  async findById(userId: string, id: string) {
    const organizationId =
      await this.operatorsRepository.resolveOrganizationId(userId);
    const cacheKey = `${CACHE_PREFIX.OPERATORS}item:${organizationId}:${id}`;

    const operator = await this.cacheService.getOrSet(
      cacheKey,
      () => this.operatorsRepository.findByIdInOrg(organizationId, id),
      CACHE_TTL.DETAIL_DEFAULT,
    );

    if (!operator) {
      throw new NotFoundException(OPERATOR_MESSAGES.NOT_FOUND);
    }
    return operator;
  }

  async create(userId: string, dto: CreateOperatorDto) {
    const organizationId =
      await this.operatorsRepository.resolveOrganizationId(userId);
    const created = await this.operatorsRepository.createInOrg(
      organizationId,
      dto,
    );
    await this.invalidateOrgCache(organizationId);
    return created;
  }

  async update(userId: string, id: string, dto: UpdateOperatorDto) {
    const organizationId =
      await this.operatorsRepository.resolveOrganizationId(userId);
    await this.findById(userId, id);
    const updated = await this.operatorsRepository.update(id, dto);
    await this.invalidateOrgCache(organizationId);
    return updated;
  }

  async delete(userId: string, id: string): Promise<void> {
    const organizationId =
      await this.operatorsRepository.resolveOrganizationId(userId);
    await this.findById(userId, id);
    await this.operatorsRepository.delete(id);
    await this.invalidateOrgCache(organizationId);
  }

  async addServiceArea(
    userId: string,
    operatorId: string,
    dto: CreateServiceAreaDto,
  ) {
    const operator = await this.operatorsRepository.findOperatorInOrg(
      userId,
      operatorId,
    );
    if (!operator) {
      throw new NotFoundException(OPERATOR_MESSAGES.NOT_FOUND);
    }
    const created = await this.operatorsRepository.createServiceArea(
      operator.organizationId,
      operatorId,
      dto,
    );
    await this.invalidateOrgCache(operator.organizationId);
    return created;
  }

  async removeServiceArea(userId: string, areaId: string): Promise<void> {
    const area = await this.operatorsRepository.findServiceAreaInOrg(
      userId,
      areaId,
    );
    if (!area) {
      throw new NotFoundException(OPERATOR_MESSAGES.AREA_NOT_FOUND);
    }
    await this.operatorsRepository.deleteServiceArea(areaId);
    await this.cacheService.delByPrefix(CACHE_PREFIX.OPERATORS);
  }
}
