import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import { CacheService } from 'src/core/cache/services/cache.service';
import {
  CACHE_PREFIX,
  CACHE_TTL,
} from 'src/core/cache/constants/cache-keys.constants';
import {
  CreateMaintenancePlanDto,
  CreateServiceContractDto,
  CreateServiceRequestDto,
  UpdateMaintenancePlanDto,
  UpdateServiceContractDto,
  UpdateServiceRequestDto,
} from './dto/service-management.dto';

@Injectable()
export class ServiceManagementService {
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
    await this.cacheService.delByPrefix(CACHE_PREFIX.SERVICE_MANAGEMENT);
  }

  // ---- Service Requests ---------------------------------------------------

  async listServiceRequests(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.SERVICE_MANAGEMENT}requests:${scopeKey}`,
      () =>
        this.prisma.serviceRequest.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createServiceRequest(userId: string, dto: CreateServiceRequestDto) {
    const { organizationId } = await this.resolveScope(userId);
    const created = await this.prisma.serviceRequest.create({
      data: {
        organizationId,
        requestNo: dto.requestNo ?? `SR-${Date.now().toString().slice(-6)}`,
        customer: dto.customer,
        subject: dto.subject,
        channel: dto.channel,
        priority: dto.priority,
        status: dto.status ?? 'New',
        category: dto.category,
        location: dto.location,
        description: dto.description,
      },
    });
    await this.invalidate();
    return created;
  }

  async updateServiceRequest(
    userId: string,
    id: string,
    dto: UpdateServiceRequestDto,
  ) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.serviceRequest.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Service request not found');

    const updated = await this.prisma.serviceRequest.update({
      where: { id },
      data: dto,
    });
    await this.invalidate();
    return updated;
  }

  async deleteServiceRequest(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.serviceRequest.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Service request not found');

    await this.prisma.serviceRequest.delete({ where: { id } });
    await this.invalidate();
  }

  // ---- Preventive Maintenance Plans ---------------------------------------

  async listMaintenancePlans(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.SERVICE_MANAGEMENT}pm:${scopeKey}`,
      () =>
        this.prisma.maintenancePlan.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createMaintenancePlan(userId: string, dto: CreateMaintenancePlanDto) {
    const { organizationId } = await this.resolveScope(userId);
    const created = await this.prisma.maintenancePlan.create({
      data: {
        organizationId,
        planNo: dto.planNo ?? `PM-${Date.now().toString().slice(-6)}`,
        title: dto.title,
        assetName: dto.assetName,
        customer: dto.customer,
        frequency: dto.frequency,
        nextDueDate: dto.nextDueDate,
        assignedTech: dto.assignedTech,
        status: dto.status ?? 'Scheduled',
        checklist: (dto.checklist ?? []) as Prisma.InputJsonValue,
      },
    });
    await this.invalidate();
    return created;
  }

  async updateMaintenancePlan(
    userId: string,
    id: string,
    dto: UpdateMaintenancePlanDto,
  ) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.maintenancePlan.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Maintenance plan not found');

    const { checklist, ...rest } = dto;
    const updated = await this.prisma.maintenancePlan.update({
      where: { id },
      data: {
        ...rest,
        ...(checklist !== undefined
          ? { checklist: checklist as Prisma.InputJsonValue }
          : {}),
      },
    });
    await this.invalidate();
    return updated;
  }

  async deleteMaintenancePlan(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.maintenancePlan.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Maintenance plan not found');

    await this.prisma.maintenancePlan.delete({ where: { id } });
    await this.invalidate();
  }

  // ---- Service Contracts --------------------------------------------------

  async listContracts(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.SERVICE_MANAGEMENT}contracts:${scopeKey}`,
      () =>
        this.prisma.serviceContract.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createContract(userId: string, dto: CreateServiceContractDto) {
    const { organizationId } = await this.resolveScope(userId);
    const created = await this.prisma.serviceContract.create({
      data: {
        organizationId,
        contractNo: dto.contractNo ?? `CTR-${Date.now().toString().slice(-6)}`,
        customer: dto.customer,
        tier: dto.tier,
        status: dto.status ?? 'Active',
        startDate: dto.startDate,
        endDate: dto.endDate,
        annualValue: dto.annualValue,
        responseSlaHours: dto.responseSlaHours,
        assetsCovered: dto.assetsCovered,
        autoRenew: dto.autoRenew ?? true,
      },
    });
    await this.invalidate();
    return created;
  }

  async updateContract(
    userId: string,
    id: string,
    dto: UpdateServiceContractDto,
  ) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.serviceContract.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Service contract not found');

    const updated = await this.prisma.serviceContract.update({
      where: { id },
      data: dto,
    });
    await this.invalidate();
    return updated;
  }

  async deleteContract(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.serviceContract.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Service contract not found');

    await this.prisma.serviceContract.delete({ where: { id } });
    await this.invalidate();
  }
}
