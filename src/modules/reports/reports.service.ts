import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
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
import { STORAGE_PROVIDER } from 'src/core/storage/constants/storage.constants';
import type { StorageProvider } from 'src/core/storage/interfaces/storage-provider.interface';
import { CloudFrontSignerService } from 'src/core/storage/services/cloudfront-signer.service';
import {
  CreateReportDto,
  GenerateReportDto,
  QueryReportsDto,
  UpdateReportDto,
} from './dto/report.dto';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
    @Inject(STORAGE_PROVIDER)
    private readonly storageProvider: StorageProvider,
    private readonly cloudFrontSigner: CloudFrontSignerService,
  ) {}

  private async resolveScope(
    userId: string,
    requestedOrgId?: string,
  ): Promise<{ organizationId: string; isPlatform: boolean }> {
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

    const isPlatform = user.organization?.type === 'platform';
    const organizationId =
      isPlatform && requestedOrgId ? requestedOrgId : user.organizationId;

    return { organizationId, isPlatform };
  }

  private async invalidateReportsCache(organizationId: string) {
    await this.cacheService.delByPrefix(
      `${CACHE_PREFIX.REPORTS}list:${organizationId}:`,
      `${CACHE_PREFIX.REPORTS}history:${organizationId}:`,
    );
  }

  private sanitizeFilename(name: string): string {
    return (
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'report'
    );
  }

  async findAll(userId: string, query: QueryReportsDto) {
    const { organizationId } = await this.resolveScope(
      userId,
      query.organizationId,
    );
    const cacheKey = `${CACHE_PREFIX.REPORTS}list:${organizationId}:all`;

    return this.cacheService.getOrSet(
      cacheKey,
      async () => {
        const rows = await this.prisma.reportDefinition.findMany({
          where: { organizationId },
          orderBy: { createdAt: 'desc' },
        });
        return rows.map((r) => ({
          id: r.id,
          tenantOrganizationId: r.organizationId,
          name: r.name,
          source: r.sourceKey,
          format: r.format,
          columns: r.columns,
          filters: r.filters ?? {},
          schedule: r.schedule ?? undefined,
          createdBy: r.createdBy,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        }));
      },
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async create(userId: string, dto: CreateReportDto) {
    const { organizationId } = await this.resolveScope(
      userId,
      dto.organizationId,
    );

    const created = await this.prisma.reportDefinition.create({
      data: {
        ...(dto.id ? { id: dto.id } : {}),
        organizationId,
        name: dto.name.trim(),
        sourceKey: dto.source,
        format: dto.format ?? 'csv',
        columns: dto.columns ?? [],
        filters: (dto.filters ?? {}) as Prisma.InputJsonValue,
        schedule: dto.schedule
          ? (dto.schedule as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        createdBy: userId,
      },
    });

    await this.invalidateReportsCache(organizationId);
    return {
      id: created.id,
      tenantOrganizationId: created.organizationId,
      name: created.name,
      source: created.sourceKey,
      format: created.format,
      columns: created.columns,
      filters: created.filters ?? {},
      schedule: created.schedule ?? undefined,
      createdBy: created.createdBy,
      createdAt: created.createdAt,
    };
  }

  async update(userId: string, id: string, dto: UpdateReportDto) {
    const { organizationId } = await this.resolveScope(userId);
    const existing = await this.prisma.reportDefinition.findFirst({
      where: { id, organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Report definition not found');
    }

    const updated = await this.prisma.reportDefinition.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.format !== undefined ? { format: dto.format } : {}),
        ...(dto.columns !== undefined ? { columns: dto.columns } : {}),
        ...(dto.filters !== undefined
          ? { filters: dto.filters as Prisma.InputJsonValue }
          : {}),
        ...(dto.schedule !== undefined
          ? { schedule: dto.schedule as Prisma.InputJsonValue }
          : {}),
      },
    });

    await this.invalidateReportsCache(organizationId);
    return {
      id: updated.id,
      tenantOrganizationId: updated.organizationId,
      name: updated.name,
      source: updated.sourceKey,
      format: updated.format,
      columns: updated.columns,
      filters: updated.filters ?? {},
      schedule: updated.schedule ?? undefined,
      createdBy: updated.createdBy,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  }

  async remove(userId: string, id: string) {
    const { organizationId } = await this.resolveScope(userId);
    const existing = await this.prisma.reportDefinition.findFirst({
      where: { id, organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Report definition not found');
    }

    await this.prisma.reportDefinition.delete({ where: { id } });
    await this.invalidateReportsCache(organizationId);
    return { deleted: true };
  }

  async generate(userId: string, dto: GenerateReportDto) {
    const { organizationId } = await this.resolveScope(
      userId,
      dto.config.organizationId,
    );
    const runId = randomUUID();
    const format = dto.config.format ?? 'csv';
    const sanitizedName = this.sanitizeFilename(dto.config.name);
    const s3Key = `tenants/${organizationId}/reports/${runId}/${sanitizedName}.${format}`;

    const columns = dto.config.columns ?? ['id', 'name', 'status'];
    const payload =
      format === 'json'
        ? JSON.stringify({
            report: dto.config.name,
            source: dto.config.source,
            columns,
            rowCount: dto.rowCount ?? 0,
            generatedAt: new Date().toISOString(),
          })
        : `${columns.join(',')}\n`;
    const body = Buffer.from(payload, 'utf-8');

    const contentTypeMap: Record<string, string> = {
      csv: 'text/csv',
      json: 'application/json',
      pdf: 'application/pdf',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };

    try {
      await this.storageProvider.put({
        key: s3Key,
        body,
        contentType: contentTypeMap[format] ?? 'application/octet-stream',
        contentDisposition: `attachment; filename="${sanitizedName}.${format}"`,
      });
    } catch {
      // Allow recording run metadata even if S3 is not configured in local dev
    }

    const run = await this.prisma.reportRun.create({
      data: {
        id: runId,
        reportId: dto.config.id ?? null,
        organizationId,
        name: dto.config.name,
        source: dto.config.source,
        format,
        status: 'completed',
        rowCount: dto.rowCount ?? 0,
        fileSizeBytes: body.byteLength,
        s3Key,
        generatedBy: userId,
      },
    });

    await this.invalidateReportsCache(organizationId);
    return {
      id: run.id,
      reportId: run.reportId,
      tenantOrganizationId: run.organizationId,
      name: run.name,
      source: run.source,
      format: run.format,
      status: run.status,
      rowCount: run.rowCount,
      fileSizeBytes: run.fileSizeBytes,
      s3Key: run.s3Key,
      generatedBy: run.generatedBy,
      generatedAt: run.generatedAt,
    };
  }

  async getHistory(userId: string, query: QueryReportsDto) {
    const { organizationId } = await this.resolveScope(
      userId,
      query.organizationId,
    );
    const { page, limit, skip, take } = normalizePagination(query);
    const hash = this.cacheService.hashParams({ page, limit });
    const cacheKey = `${CACHE_PREFIX.REPORTS}history:${organizationId}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      async () => {
        const [rows, count] = await Promise.all([
          this.prisma.reportRun.findMany({
            where: { organizationId },
            orderBy: { generatedAt: 'desc' },
            skip,
            take,
          }),
          this.prisma.reportRun.count({ where: { organizationId } }),
        ]);

        return {
          items: rows.map((run) => ({
            id: run.id,
            reportId: run.reportId,
            tenantOrganizationId: run.organizationId,
            name: run.name,
            source: run.source,
            format: run.format,
            status: run.status,
            rowCount: run.rowCount,
            fileSizeBytes: run.fileSizeBytes,
            s3Key: run.s3Key,
            generatedBy: run.generatedBy,
            generatedAt: run.generatedAt,
          })),
          total: count,
        };
      },
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(items, total, page, limit);
  }

  async getDownloadUrl(userId: string, runId: string) {
    const { organizationId } = await this.resolveScope(userId);
    const run = await this.prisma.reportRun.findFirst({
      where: { id: runId, organizationId },
    });
    if (!run) {
      throw new NotFoundException('Report run not found');
    }

    const expiresIn = 300;
    const url = this.cloudFrontSigner.getSignedUrl(run.s3Key, expiresIn);
    return { url, expiresIn };
  }

  async clearHistory(userId: string) {
    const { organizationId } = await this.resolveScope(userId);
    const runs = await this.prisma.reportRun.findMany({
      where: { organizationId },
      select: { s3Key: true },
    });

    await Promise.allSettled(
      runs.map((r) => this.storageProvider.delete(r.s3Key)),
    );

    const result = await this.prisma.reportRun.deleteMany({
      where: { organizationId },
    });

    await this.invalidateReportsCache(organizationId);
    return { deletedCount: result.count };
  }
}
