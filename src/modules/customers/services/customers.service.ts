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
import { CustomersRepository } from '../repositories/customers.repository';
import { CustomerResponse } from '../responses/customer.response';
import { CreateCustomerDto } from '../dto/create-customer.dto';
import { UpdateCustomerDto } from '../dto/update-customer.dto';
import { CUSTOMER_MESSAGES } from '../constants/customer.constants';

@Injectable()
export class CustomersService {
  constructor(
    private readonly customersRepository: CustomersRepository,
    private readonly cacheService: CacheService,
  ) {}

  private async invalidateCaches(includeSynced = false) {
    if (includeSynced) {
      await this.cacheService.delByPrefix(
        CACHE_PREFIX.CUSTOMERS,
        CACHE_PREFIX.LOCATIONS,
        CACHE_PREFIX.ORGANIZATIONS,
        CACHE_PREFIX.USERS,
        CACHE_PREFIX.WORK_ORDERS,
        CACHE_PREFIX.SERVICE_CASES,
      );
      return;
    }
    await this.cacheService.delByPrefix(
      CACHE_PREFIX.CUSTOMERS,
      CACHE_PREFIX.LOCATIONS,
    );
  }

  async findAll(
    userId: string,
    query?: PaginationParams,
  ): Promise<PaginatedResult<CustomerResponse>> {
    const { scope, scopeKey } =
      await this.customersRepository.resolveReadScope(userId);
    const { page, limit, skip, take, search } = normalizePagination(query);
    const hash = this.cacheService.hashParams({ page, limit, search });
    const cacheKey = `${CACHE_PREFIX.CUSTOMERS}list:${scopeKey}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.customersRepository.findAllPaginated(scope, {
          skip,
          take,
          search,
        }),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(items, total, page, limit);
  }

  async findById(userId: string, id: string): Promise<CustomerResponse> {
    const { scope, scopeKey } =
      await this.customersRepository.resolveReadScope(userId);
    const cacheKey = `${CACHE_PREFIX.CUSTOMERS}item:${scopeKey}:${id}`;

    const customer = await this.cacheService.getOrSet(
      cacheKey,
      () => this.customersRepository.findByIdWithScope(scope, id),
      CACHE_TTL.DETAIL_DEFAULT,
    );

    if (!customer) {
      throw new NotFoundException(CUSTOMER_MESSAGES.NOT_FOUND);
    }

    return customer;
  }

  async create(userId: string, dto: CreateCustomerDto) {
    const created = await this.customersRepository.create(userId, dto);
    await this.invalidateCaches();
    return created;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateCustomerDto,
  ): Promise<CustomerResponse> {
    await this.findById(userId, id);

    const updated = await this.customersRepository.update(id, dto);
    await this.invalidateCaches(true);
    return updated;
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findById(userId, id);

    await this.customersRepository.delete(id);
    await this.invalidateCaches(true);
  }
}
