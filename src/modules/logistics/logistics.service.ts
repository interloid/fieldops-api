import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/core/database/prisma.service';
import { CacheService } from 'src/core/cache/services/cache.service';
import {
  CACHE_PREFIX,
  CACHE_TTL,
} from 'src/core/cache/constants/cache-keys.constants';
import {
  CreateStockTransferDto,
  CreateWarehouseDto,
  UpdateStockTransferDto,
  UpdateWarehouseDto,
} from './dto/logistics.dto';

@Injectable()
export class LogisticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
  ) {}

  private async resolveScope(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        organizationId: true,
        organization: { select: { type: true } },
      },
    });
    if (!user) throw new NotFoundException('User organization not found');
    const isPlatform = user.organization?.type === 'platform';
    return {
      organizationId: user.organizationId,
      where: isPlatform ? {} : { organizationId: user.organizationId },
      scopeKey: isPlatform ? 'platform' : `org:${user.organizationId}`,
    };
  }

  private async invalidate() {
    await this.cacheService.delByPrefix(CACHE_PREFIX.LOGISTICS);
  }

  // ---- Warehouses ---------------------------------------------------------

  async listWarehouses(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.LOGISTICS}warehouses:${scopeKey}`,
      () =>
        this.prisma.warehouse.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createWarehouse(userId: string, dto: CreateWarehouseDto) {
    const { organizationId } = await this.resolveScope(userId);
    const created = await this.prisma.warehouse.create({
      data: {
        organizationId,
        code: dto.code,
        name: dto.name,
        type: dto.type,
        city: dto.city,
        region: dto.region ?? '',
        manager: dto.manager,
        capacityUnits: dto.capacityUnits ?? 100,
        occupiedUnits: dto.occupiedUnits ?? 0,
        cycleCountStatus: dto.cycleCountStatus ?? 'Reconciled',
        lastCountedAt:
          dto.lastCountedAt ?? new Date().toISOString().slice(0, 10),
      },
    });
    await this.invalidate();
    return created;
  }

  async updateWarehouse(userId: string, id: string, dto: UpdateWarehouseDto) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.warehouse.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Warehouse not found');

    const updated = await this.prisma.warehouse.update({
      where: { id },
      data: dto,
    });
    await this.invalidate();
    return updated;
  }

  async deleteWarehouse(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.warehouse.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Warehouse not found');

    await this.prisma.warehouse.delete({ where: { id } });
    await this.invalidate();
  }

  // ---- Stock Transfers ----------------------------------------------------

  async listStockTransfers(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.LOGISTICS}transfers:${scopeKey}`,
      () =>
        this.prisma.stockTransfer.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createStockTransfer(userId: string, dto: CreateStockTransferDto) {
    const { organizationId } = await this.resolveScope(userId);
    const transferNo =
      dto.transferNo ?? `STR-${Date.now().toString().slice(-6)}`;
    const created = await this.prisma.stockTransfer.create({
      data: {
        organizationId,
        transferNo,
        partName: dto.partName,
        sku: dto.sku,
        quantity: dto.quantity,
        fromWarehouse: dto.fromWarehouse,
        toWarehouse: dto.toWarehouse,
        status: dto.status ?? 'Requested',
        requestedBy: dto.requestedBy,
        eta: dto.eta ?? 'TBD',
      },
    });
    await this.invalidate();
    return created;
  }

  async updateStockTransfer(
    userId: string,
    id: string,
    dto: UpdateStockTransferDto,
  ) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.stockTransfer.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Stock transfer not found');

    const updated = await this.prisma.stockTransfer.update({
      where: { id },
      data: dto,
    });
    await this.invalidate();
    return updated;
  }

  async deleteStockTransfer(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.stockTransfer.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Stock transfer not found');

    await this.prisma.stockTransfer.delete({ where: { id } });
    await this.invalidate();
  }
}
