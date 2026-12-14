import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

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
import { OrganizationsRepository } from '../repositories/organizations.repository';
import { OrganizationResponse } from '../responses/organization.response';
import { CreateOrganizationDto } from '../dto/create-organization.dto';
import { UpdateOrganizationDto } from '../dto/update-organization.dto';
import { ORGANIZATION_MESSAGES } from '../constants/organization.constants';

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly organizationsRepository: OrganizationsRepository,
    private readonly cacheService: CacheService,
  ) {}

  private async invalidateOrganizationCaches() {
    await this.cacheService.delByPrefix(
      CACHE_PREFIX.ORGANIZATIONS,
      CACHE_PREFIX.SERVICE_CASES,
      CACHE_PREFIX.WORK_ORDERS,
      CACHE_PREFIX.CUSTOMERS,
      CACHE_PREFIX.OPERATORS,
    );
  }

  async findCurrent(userId: string): Promise<OrganizationResponse> {
    const cacheKey = `${CACHE_PREFIX.ORGANIZATIONS}current:${userId}`;
    const organization = await this.cacheService.getOrSet(
      cacheKey,
      () => this.organizationsRepository.findByUserId(userId),
      CACHE_TTL.ORGANIZATION,
    );

    if (!organization) {
      throw new NotFoundException(ORGANIZATION_MESSAGES.NOT_FOUND);
    }

    return organization;
  }

  async updateCurrent(
    userId: string,
    dto: UpdateOrganizationDto,
  ): Promise<OrganizationResponse> {
    const userContext =
      await this.organizationsRepository.getUserOrgContext(userId);
    if (!userContext || !userContext.organizationId) {
      throw new NotFoundException(ORGANIZATION_MESSAGES.NOT_FOUND);
    }

    if (!userContext.isOrgAdmin) {
      throw new ForbiddenException(
        'Only organization administrators can update organization details.',
      );
    }

    const updated = await this.organizationsRepository.update(
      userContext.organizationId,
      dto,
    );
    await this.invalidateOrganizationCaches();
    return updated;
  }

  async findAll(
    actorUserId?: string,
    query?: { status?: string; type?: string } & PaginationParams,
  ): Promise<PaginatedResult<OrganizationResponse>> {
    if (actorUserId) {
      await this.assertPlatform(actorUserId);
    }
    const { page, limit, skip, take, search } = normalizePagination(query);
    const status = query?.status?.trim() || undefined;
    const type = query?.type?.trim() || undefined;
    const hash = this.cacheService.hashParams({
      status,
      type,
      page,
      limit,
      search,
    });
    const cacheKey = `${CACHE_PREFIX.ORGANIZATIONS}list:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.organizationsRepository.findAllPaginated({
          status,
          type,
          skip,
          take,
          search,
        }),
      CACHE_TTL.ORGANIZATION,
    );

    return buildPaginatedResult(items, total, page, limit);
  }

  /** Only platform (FieldOps) staff may review/verify tenants. */
  private async assertPlatform(userId: string): Promise<void> {
    const type = await this.organizationsRepository.orgTypeForUser(userId);
    if (type !== 'platform') {
      throw new ForbiddenException(
        'Only FieldOps platform staff can review organizations.',
      );
    }
  }

  /** Platform-only: list orgs for verification review, optionally by status. */
  async findForReview(
    actorUserId: string,
    query?: { status?: string } & PaginationParams,
  ): Promise<PaginatedResult<OrganizationResponse>> {
    await this.assertPlatform(actorUserId);
    const { page, limit, skip, take, search } = normalizePagination(query);
    const status = query?.status?.trim() || undefined;
    const hash = this.cacheService.hashParams({ status, page, limit, search });
    const cacheKey = `${CACHE_PREFIX.ORGANIZATIONS}review:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.organizationsRepository.findAllPaginated({
          status,
          skip,
          take,
          search,
        }),
      CACHE_TTL.ORGANIZATION,
    );

    return buildPaginatedResult(items, total, page, limit);
  }

  /** Platform-only: mark an org verified/rejected/pending. */
  async setVerification(
    actorUserId: string,
    id: string,
    status: 'verified' | 'rejected' | 'pending',
    note?: string,
  ) {
    await this.assertPlatform(actorUserId);
    await this.findById(id);
    const updated = await this.organizationsRepository.setVerification(
      id,
      status,
      note,
    );
    await this.invalidateOrganizationCaches();
    return updated;
  }

  async findById(id: string): Promise<OrganizationResponse> {
    const cacheKey = `${CACHE_PREFIX.ORGANIZATIONS}id:${id}`;
    const organization = await this.cacheService.getOrSet(
      cacheKey,
      () => this.organizationsRepository.findById(id),
      CACHE_TTL.ORGANIZATION,
    );

    if (!organization) {
      throw new NotFoundException(ORGANIZATION_MESSAGES.NOT_FOUND);
    }

    return organization;
  }

  async create(dto: CreateOrganizationDto, actorUserId?: string) {
    if (actorUserId) {
      await this.assertPlatform(actorUserId);
    }
    const created = await this.organizationsRepository.create(dto);
    await this.invalidateOrganizationCaches();
    return created;
  }

  async getCurrentProfile(userId: string) {
    const org = await this.findCurrent(userId);
    return org.profile ?? {};
  }

  async updateCurrentProfile(
    userId: string,
    profile: Record<string, unknown>,
  ): Promise<OrganizationResponse> {
    const userContext =
      await this.organizationsRepository.getUserOrgContext(userId);
    if (!userContext || !userContext.organizationId) {
      throw new NotFoundException(ORGANIZATION_MESSAGES.NOT_FOUND);
    }
    if (!userContext.isOrgAdmin) {
      throw new ForbiddenException(
        'Only organization administrators can update organization details.',
      );
    }
    const updated = await this.organizationsRepository.updateProfile(
      userContext.organizationId,
      profile,
    );
    await this.invalidateOrganizationCaches();
    return updated;
  }

  async getProfileById(actorUserId: string, id: string) {
    await this.assertPlatform(actorUserId);
    const org = await this.findById(id);
    return org.profile ?? {};
  }

  async updateProfileById(
    actorUserId: string,
    id: string,
    profile: Record<string, unknown>,
  ): Promise<OrganizationResponse> {
    await this.assertPlatform(actorUserId);
    await this.findById(id);
    const updated = await this.organizationsRepository.updateProfile(
      id,
      profile,
    );
    await this.invalidateOrganizationCaches();
    return updated;
  }

  async update(
    id: string,
    dto: UpdateOrganizationDto,
  ): Promise<OrganizationResponse> {
    await this.findById(id);

    const updated = await this.organizationsRepository.update(id, dto);
    await this.invalidateOrganizationCaches();
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.findById(id);

    await this.organizationsRepository.delete(id);
    await this.invalidateOrganizationCaches();
  }
}
