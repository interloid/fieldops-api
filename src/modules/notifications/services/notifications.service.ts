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
import { NotificationsRepository } from '../repositories/notifications.repository';
import { NotificationResponse } from '../responses/notification.response';
import { CreateNotificationDto } from '../dto/create-notification.dto';
import { NOTIFICATION_MESSAGES } from '../constants/notification.constants';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly notificationsRepository: NotificationsRepository,
    private readonly cacheService: CacheService,
  ) {}

  private async invalidateOrgCache(organizationId: string) {
    await this.cacheService.delByPrefix(
      `${CACHE_PREFIX.NOTIFICATIONS}list:${organizationId}:`,
    );
  }

  private async invalidateUserCache(organizationId: string, userId: string) {
    await this.cacheService.delByPrefix(
      `${CACHE_PREFIX.NOTIFICATIONS}list:${organizationId}:${userId}:`,
    );
  }

  async findAll(
    userId: string,
    query?: PaginationParams,
  ): Promise<PaginatedResult<NotificationResponse>> {
    const context =
      await this.notificationsRepository.resolveUserContext(userId);
    const { page, limit, skip, take, search } = normalizePagination(query);
    const hash = this.cacheService.hashParams({ page, limit, search });
    const cacheKey = `${CACHE_PREFIX.NOTIFICATIONS}list:${context.organizationId}:${userId}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.notificationsRepository.findAllPaginated(context, userId, {
          skip,
          take,
          search,
        }),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(items, total, page, limit);
  }

  async findById(userId: string, id: string): Promise<NotificationResponse> {
    const context =
      await this.notificationsRepository.resolveUserContext(userId);
    const notification = await this.notificationsRepository.findById(
      context,
      userId,
      id,
    );

    if (!notification) {
      throw new NotFoundException(NOTIFICATION_MESSAGES.NOT_FOUND);
    }

    return notification;
  }

  async create(userId: string, dto: CreateNotificationDto) {
    const context =
      await this.notificationsRepository.resolveUserContext(userId);
    const created = await this.notificationsRepository.createInOrg(
      context.organizationId,
      userId,
      dto,
    );
    await this.invalidateOrgCache(context.organizationId);
    return created;
  }

  async markAsRead(userId: string, id: string): Promise<NotificationResponse> {
    const context =
      await this.notificationsRepository.resolveUserContext(userId);
    const existing = await this.notificationsRepository.findById(
      context,
      userId,
      id,
    );

    if (!existing) {
      throw new NotFoundException(NOTIFICATION_MESSAGES.NOT_FOUND);
    }

    const updated = await this.notificationsRepository.markAsRead(userId, id);
    if (!updated) {
      throw new NotFoundException(NOTIFICATION_MESSAGES.NOT_FOUND);
    }

    await this.invalidateUserCache(context.organizationId, userId);
    return updated;
  }

  async markAllAsRead(userId: string) {
    const context =
      await this.notificationsRepository.resolveUserContext(userId);
    const result = await this.notificationsRepository.markAllAsReadForUser(
      context,
      userId,
    );
    await this.invalidateUserCache(context.organizationId, userId);
    return result;
  }

  async delete(userId: string, id: string): Promise<void> {
    const context =
      await this.notificationsRepository.resolveUserContext(userId);
    const existing = await this.notificationsRepository.findById(
      context,
      userId,
      id,
    );

    if (!existing) {
      throw new NotFoundException(NOTIFICATION_MESSAGES.NOT_FOUND);
    }

    await this.notificationsRepository.delete(id);
    await this.invalidateOrgCache(context.organizationId);
  }
}
