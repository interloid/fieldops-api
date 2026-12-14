import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import { CacheService } from 'src/core/cache/services/cache.service';
import {
  CACHE_PREFIX,
  CACHE_TTL,
} from 'src/core/cache/constants/cache-keys.constants';
import {
  CreateAuditLogDto,
  CreateReportDefinitionDto,
  CreateRoleMatrixDto,
  CreateWebhookDto,
  UpdateIntegrationConnectorDto,
  UpdateReportDefinitionDto,
  UpdateRoleMatrixDto,
  UpdateWebhookDto,
  UpsertIntegrationConnectorDto,
} from './dto/platform-ops.dto';

@Injectable()
export class PlatformOpsService {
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
    await this.cacheService.delByPrefix(CACHE_PREFIX.PLATFORM_OPS);
  }

  // ---- Roles & Permissions ------------------------------------------------

  async listRoles(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.PLATFORM_OPS}roles:${scopeKey}`,
      () =>
        this.prisma.rolePermissionMatrix.findMany({
          where,
          orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }],
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createRole(userId: string, dto: CreateRoleMatrixDto) {
    const { organizationId } = await this.resolveScope(userId);
    const created = await this.prisma.rolePermissionMatrix.create({
      data: {
        organizationId,
        roleName: dto.roleName,
        description: dto.description ?? null,
        isSystem: dto.isSystem ?? false,
        permissions: dto.permissions as Prisma.InputJsonValue,
      },
    });
    await this.invalidate();
    return created;
  }

  async updateRole(userId: string, id: string, dto: UpdateRoleMatrixDto) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.rolePermissionMatrix.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Role definition not found');

    const { permissions, ...rest } = dto;
    const updated = await this.prisma.rolePermissionMatrix.update({
      where: { id },
      data: {
        ...rest,
        ...(permissions !== undefined
          ? { permissions: permissions as Prisma.InputJsonValue }
          : {}),
      },
    });
    await this.invalidate();
    return updated;
  }

  async deleteRole(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.rolePermissionMatrix.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Role definition not found');
    if (existing.isSystem) {
      throw new BadRequestException('System roles cannot be deleted');
    }

    await this.prisma.rolePermissionMatrix.delete({ where: { id } });
    await this.invalidate();
  }

  // ---- Integrations & Webhooks --------------------------------------------

  async listConnectors(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.PLATFORM_OPS}connectors:${scopeKey}`,
      () =>
        this.prisma.integrationConnector.findMany({
          where,
          orderBy: { createdAt: 'asc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async upsertConnector(userId: string, dto: UpsertIntegrationConnectorDto) {
    const { organizationId } = await this.resolveScope(userId);
    const existing = await this.prisma.integrationConnector.findFirst({
      where: { organizationId, key: dto.key },
    });

    const result = existing
      ? await this.prisma.integrationConnector.update({
          where: { id: existing.id },
          data: {
            name: dto.name,
            category: dto.category,
            description: dto.description,
            status: dto.status ?? existing.status,
            endpointUrl: dto.endpointUrl ?? existing.endpointUrl,
            apiKeyMasked: dto.apiKeyMasked ?? existing.apiKeyMasked,
            syncFrequency: dto.syncFrequency ?? existing.syncFrequency,
            lastSyncAt: dto.lastSyncAt ?? existing.lastSyncAt,
            eventsProcessed: dto.eventsProcessed ?? existing.eventsProcessed,
          },
        })
      : await this.prisma.integrationConnector.create({
          data: {
            organizationId,
            key: dto.key,
            name: dto.name,
            category: dto.category,
            description: dto.description,
            status: dto.status ?? 'Connected',
            endpointUrl: dto.endpointUrl ?? null,
            apiKeyMasked: dto.apiKeyMasked ?? null,
            syncFrequency: dto.syncFrequency ?? 'Hourly',
            lastSyncAt: dto.lastSyncAt ?? new Date().toISOString(),
            eventsProcessed: dto.eventsProcessed ?? 0,
          },
        });

    await this.invalidate();
    return result;
  }

  async updateConnector(
    userId: string,
    id: string,
    dto: UpdateIntegrationConnectorDto,
  ) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.integrationConnector.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Connector not found');

    const updated = await this.prisma.integrationConnector.update({
      where: { id },
      data: dto,
    });
    await this.invalidate();
    return updated;
  }

  async deleteConnector(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.integrationConnector.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Connector not found');

    await this.prisma.integrationConnector.delete({ where: { id } });
    await this.invalidate();
  }

  async listWebhooks(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.PLATFORM_OPS}webhooks:${scopeKey}`,
      () =>
        this.prisma.integrationWebhook.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createWebhook(userId: string, dto: CreateWebhookDto) {
    const { organizationId } = await this.resolveScope(userId);
    const created = await this.prisma.integrationWebhook.create({
      data: {
        organizationId,
        url: dto.url,
        events: dto.events,
        active: dto.active ?? true,
      },
    });
    await this.invalidate();
    return created;
  }

  async updateWebhook(userId: string, id: string, dto: UpdateWebhookDto) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.integrationWebhook.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Webhook not found');

    const updated = await this.prisma.integrationWebhook.update({
      where: { id },
      data: dto,
    });
    await this.invalidate();
    return updated;
  }

  async deleteWebhook(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.integrationWebhook.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Webhook not found');

    await this.prisma.integrationWebhook.delete({ where: { id } });
    await this.invalidate();
  }

  // ---- Audit Logs ---------------------------------------------------------

  async listAuditLogs(
    userId: string,
    query?: { severity?: string; entityType?: string; search?: string },
  ) {
    const { where } = await this.resolveScope(userId);
    const filterWhere: Prisma.AuditLogWhereInput = {
      ...where,
      ...(query?.severity ? { severity: query.severity } : {}),
      ...(query?.entityType ? { entityType: query.entityType } : {}),
      ...(query?.search
        ? {
            OR: [
              { actor: { contains: query.search, mode: 'insensitive' } },
              { action: { contains: query.search, mode: 'insensitive' } },
              { entityRef: { contains: query.search, mode: 'insensitive' } },
              { summary: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.auditLog.findMany({
      where: filterWhere,
      orderBy: { createdAt: 'desc' },
      take: 250,
    });
  }

  async createAuditLog(userId: string, dto: CreateAuditLogDto) {
    const { organizationId } = await this.resolveScope(userId);
    return this.prisma.auditLog.create({
      data: {
        organizationId,
        actor: dto.actor,
        actorRole: dto.actorRole,
        action: dto.action,
        entityType: dto.entityType,
        entityRef: dto.entityRef,
        severity: dto.severity ?? 'Info',
        summary: dto.summary,
        ipAddress: dto.ipAddress ?? null,
      },
    });
  }

  // ---- Reports ------------------------------------------------------------

  async listReports(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.PLATFORM_OPS}reports:${scopeKey}`,
      () =>
        this.prisma.reportDefinition.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createReport(userId: string, dto: CreateReportDefinitionDto) {
    const { organizationId } = await this.resolveScope(userId);
    const created = await this.prisma.reportDefinition.create({
      data: {
        organizationId,
        name: dto.name,
        sourceKey: dto.sourceKey,
        columns: dto.columns,
        ...(dto.filters !== undefined
          ? { filters: dto.filters as Prisma.InputJsonValue }
          : {}),
        schedule: dto.schedule ?? Prisma.JsonNull,
        createdBy: dto.createdBy ?? null,
      },
    });
    await this.invalidate();
    return created;
  }

  async updateReport(
    userId: string,
    id: string,
    dto: UpdateReportDefinitionDto,
  ) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.reportDefinition.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Report definition not found');

    const { filters, ...rest } = dto;
    const updated = await this.prisma.reportDefinition.update({
      where: { id },
      data: {
        ...rest,
        ...(filters !== undefined
          ? { filters: filters as Prisma.InputJsonValue }
          : {}),
      },
    });
    await this.invalidate();
    return updated;
  }

  async deleteReport(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.reportDefinition.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Report definition not found');

    await this.prisma.reportDefinition.delete({ where: { id } });
    await this.invalidate();
  }
}
