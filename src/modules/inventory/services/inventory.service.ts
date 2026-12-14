import { Injectable, NotFoundException } from '@nestjs/common';
import {
  buildPaginatedResult,
  normalizePagination,
} from 'src/common/pagination/pagination.util';
import { PrismaService } from 'src/core/database/prisma.service';
import { CacheService } from 'src/core/cache/services/cache.service';
import {
  CACHE_PREFIX,
  CACHE_TTL,
} from 'src/core/cache/constants/cache-keys.constants';
import {
  AdjustInventoryDto,
  QueryInventoryDto,
  QueryMovementsDto,
} from '../dto/inventory.dto';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
  ) {}

  private async resolveScope(
    userId: string,
    requestedOrgId?: string,
  ): Promise<{ organizationId?: string; scopeKey: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        organizationId: true,
        organization: { select: { type: true } },
      },
    });
    if (!user) {
      throw new NotFoundException('User organization not found');
    }

    if (user.organization?.type === 'platform') {
      if (requestedOrgId) {
        return {
          organizationId: requestedOrgId,
          scopeKey: `org:${requestedOrgId}`,
        };
      }
      return { organizationId: undefined, scopeKey: 'platform' };
    }

    return {
      organizationId: user.organizationId,
      scopeKey: `org:${user.organizationId}`,
    };
  }

  private async invalidateInventoryCache(organizationId: string) {
    await this.cacheService.delByPrefix(
      `${CACHE_PREFIX.INVENTORY}list:org:${organizationId}:`,
      `${CACHE_PREFIX.INVENTORY}list:platform:`,
      `${CACHE_PREFIX.INVENTORY}movements:org:${organizationId}:`,
      `${CACHE_PREFIX.INVENTORY}movements:platform:`,
    );
  }

  async findAll(userId: string, query: QueryInventoryDto) {
    const { organizationId, scopeKey } = await this.resolveScope(
      userId,
      query.organizationId,
    );
    const { page, limit, skip, take } = normalizePagination(query);
    const lowStockOnly = query.lowStock === 'true';

    const hash = this.cacheService.hashParams({
      page,
      limit,
      warehouseId: query.warehouseId,
      partId: query.partId,
      lowStock: lowStockOnly,
    });
    const cacheKey = `${CACHE_PREFIX.INVENTORY}list:${scopeKey}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      async () => {
        const where = {
          ...(organizationId ? { organizationId } : {}),
          ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
          ...(query.partId ? { partId: query.partId } : {}),
        };

        const [rows, count] = await Promise.all([
          this.prisma.warehouseInventory.findMany({
            where,
            orderBy: { updatedAt: 'desc' },
            skip,
            take,
          }),
          this.prisma.warehouseInventory.count({ where }),
        ]);

        const filtered = lowStockOnly
          ? rows.filter((r) => r.quantity <= r.minStockLevel)
          : rows;

        return {
          items: filtered,
          total: lowStockOnly ? filtered.length : count,
        };
      },
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(items, total, page, limit);
  }

  async findByWarehouse(
    userId: string,
    warehouseId: string,
    query: QueryInventoryDto,
  ) {
    return this.findAll(userId, { ...query, warehouseId });
  }

  async adjust(userId: string, dto: AdjustInventoryDto) {
    const { organizationId } = await this.resolveScope(
      userId,
      dto.organizationId,
    );

    const warehouse = await this.prisma.warehouse.findFirst({
      where: {
        id: dto.warehouseId,
        ...(organizationId ? { organizationId } : {}),
      },
      select: { id: true, organizationId: true },
    });
    if (!warehouse) {
      throw new NotFoundException('Warehouse not found');
    }

    const targetOrgId = warehouse.organizationId;

    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.warehouseInventory.findUnique({
        where: {
          warehouseId_partId: {
            warehouseId: dto.warehouseId,
            partId: dto.partId,
          },
        },
      });

      const nextQuantity = Math.max(0, (existing?.quantity ?? 0) + dto.delta);

      const inventory = await tx.warehouseInventory.upsert({
        where: {
          warehouseId_partId: {
            warehouseId: dto.warehouseId,
            partId: dto.partId,
          },
        },
        create: {
          organizationId: targetOrgId,
          warehouseId: dto.warehouseId,
          partId: dto.partId,
          quantity: nextQuantity,
        },
        update: {
          quantity: nextQuantity,
        },
      });

      const movement = await tx.inventoryMovement.create({
        data: {
          organizationId: targetOrgId,
          warehouseId: dto.warehouseId,
          partId: dto.partId,
          delta: dto.delta,
          reason: dto.reason,
          workOrderId: dto.workOrderId ?? null,
          performedBy: userId,
        },
      });

      return { inventory, movement };
    });

    await this.invalidateInventoryCache(targetOrgId);
    return result;
  }

  async getMovements(userId: string, query: QueryMovementsDto) {
    const { organizationId, scopeKey } = await this.resolveScope(
      userId,
      query.organizationId,
    );
    const { page, limit, skip, take } = normalizePagination(query);

    const hash = this.cacheService.hashParams({
      page,
      limit,
      warehouseId: query.warehouseId,
      partId: query.partId,
    });
    const cacheKey = `${CACHE_PREFIX.INVENTORY}movements:${scopeKey}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      async () => {
        const where = {
          ...(organizationId ? { organizationId } : {}),
          ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
          ...(query.partId ? { partId: query.partId } : {}),
        };

        const [rows, count] = await Promise.all([
          this.prisma.inventoryMovement.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip,
            take,
          }),
          this.prisma.inventoryMovement.count({ where }),
        ]);

        return { items: rows, total: count };
      },
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(items, total, page, limit);
  }
}
