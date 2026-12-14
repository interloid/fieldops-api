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
  WorkOrdersRepository,
  type WorkOrderActor,
} from '../repositories/work-orders.repository';
import { WorkOrderResponse } from '../responses/work-order.response';
import { CreateWorkOrderDto } from '../dto/create-work-order.dto';
import { UpdateWorkOrderDto } from '../dto/update-work-order.dto';
import { SetStatusDto } from '../dto/set-status.dto';
import { AssignDto } from '../dto/assign.dto';
import { WORK_ORDER_MESSAGES } from '../constants/work-order.constants';
import { CloudFrontSignerService } from 'src/core/storage/services/cloudfront-signer.service';

@Injectable()
export class WorkOrdersService {
  constructor(
    private readonly workOrdersRepository: WorkOrdersRepository,
    private readonly cloudFrontSigner: CloudFrontSignerService,
    private readonly cacheService: CacheService,
  ) {}

  private signWorkOrder<T extends { attachments?: any[]; asset?: any }>(wo: T): T {
    let res = wo;
    if (wo.attachments?.length) {
      res = {
        ...res,
        attachments: this.cloudFrontSigner.signAttachments(wo.attachments),
      };
    }
    if (res.asset?.photoKey || res.asset?.photoUrl) {
      const raw = res.asset.photoKey || res.asset.photoUrl;
      const signed = raw.startsWith('data:')
        ? raw
        : this.cloudFrontSigner.getSignedUrl(raw);
      res = {
        ...res,
        asset: {
          ...res.asset,
          photoUrl: signed,
        },
      };
    }
    return res;
  }

  private async invalidateCaches() {
    await this.cacheService.delByPrefix(
      CACHE_PREFIX.WORK_ORDERS,
      CACHE_PREFIX.SLA,
    );
  }

  async findAll(
    userId: string,
    query?: PaginationParams,
    includes?: string[],
  ): Promise<PaginatedResult<WorkOrderResponse>> {
    const { scope, scopeKey } =
      await this.workOrdersRepository.resolveReadScope(userId);
    const { page, limit, skip, take, search } = normalizePagination(query);

    const hash = this.cacheService.hashParams({
      page,
      limit,
      search,
      includes: includes ?? [],
    });
    const cacheKey = `${CACHE_PREFIX.WORK_ORDERS}list:${scopeKey}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.workOrdersRepository.findAllPaginated(
          scope,
          { skip, take, search },
          includes,
        ),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(
      items.map((wo) => this.signWorkOrder(wo) as unknown as WorkOrderResponse),
      total,
      page,
      limit,
    );
  }

  async findById(
    userId: string,
    id: string,
    includes?: string[],
  ): Promise<WorkOrderResponse> {
    const { scope, scopeKey } =
      await this.workOrdersRepository.resolveReadScope(userId);
    const hash = this.cacheService.hashParams({ includes: includes ?? [] });
    const cacheKey = `${CACHE_PREFIX.WORK_ORDERS}item:${scopeKey}:${id}:${hash}`;

    const workOrder = await this.cacheService.getOrSet(
      cacheKey,
      () => this.workOrdersRepository.findByIdWithScope(scope, id, includes),
      CACHE_TTL.DETAIL_DEFAULT,
    );

    if (!workOrder) {
      throw new NotFoundException(WORK_ORDER_MESSAGES.NOT_FOUND);
    }

    return this.signWorkOrder(workOrder as any);
  }

  async findDetail(userId: string, id: string) {
    const { scope, scopeKey } =
      await this.workOrdersRepository.resolveReadScope(userId);
    const cacheKey = `${CACHE_PREFIX.WORK_ORDERS}detail:${scopeKey}:${id}`;

    const detail = await this.cacheService.getOrSet(
      cacheKey,
      () => this.workOrdersRepository.findDetailWithScope(scope, id),
      CACHE_TTL.DETAIL_DEFAULT,
    );

    if (!detail) {
      throw new NotFoundException(WORK_ORDER_MESSAGES.NOT_FOUND);
    }

    return this.signWorkOrder(detail);
  }

  async create(
    userId: string,
    dto: CreateWorkOrderDto,
    actor?: WorkOrderActor,
  ) {
    const created = await this.workOrdersRepository.create(userId, dto, actor);
    await this.invalidateCaches();
    return created;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateWorkOrderDto,
    actor?: WorkOrderActor,
  ): Promise<WorkOrderResponse> {
    await this.findById(userId, id);

    const updated = await this.workOrdersRepository.update(id, dto, actor);
    await this.invalidateCaches();
    return updated;
  }

  async setStatus(
    userId: string,
    id: string,
    dto: SetStatusDto,
    actor?: WorkOrderActor,
  ): Promise<WorkOrderResponse> {
    await this.findById(userId, id);

    const updated = await this.workOrdersRepository.setStatus(
      id,
      dto.status,
      actor,
    );
    await this.invalidateCaches();
    return updated;
  }

  async assign(
    userId: string,
    id: string,
    dto: AssignDto,
    actor?: WorkOrderActor,
  ): Promise<WorkOrderResponse> {
    await this.findById(userId, id);

    const updated = await this.workOrdersRepository.assign(
      id,
      dto.technicianId,
      actor,
    );
    await this.invalidateCaches();
    return updated;
  }

  async accept(
    userId: string,
    id: string,
    actor?: WorkOrderActor,
  ): Promise<WorkOrderResponse> {
    await this.findById(userId, id);

    const updated = await this.workOrdersRepository.accept(id, actor);
    await this.invalidateCaches();
    return updated;
  }

  async schedule(
    userId: string,
    id: string,
    dto: {
      technicianId?: string;
      scheduledDate?: string;
      estimatedHours?: number;
    },
    actor?: WorkOrderActor,
  ): Promise<WorkOrderResponse> {
    await this.findById(userId, id);

    const updated = await this.workOrdersRepository.schedule(id, dto, actor);
    await this.invalidateCaches();
    return updated;
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findById(userId, id);

    await this.workOrdersRepository.delete(id);
    await this.invalidateCaches();
  }
}
