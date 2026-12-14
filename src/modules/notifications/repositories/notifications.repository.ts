import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import { CreateNotificationDto } from '../dto/create-notification.dto';
import { NotificationResponse } from '../responses/notification.response';

export interface NotificationUserContext {
  organizationId: string;
  roles: string[];
}

function buildSelectNotification(userId: string) {
  return {
    id: true,
    userId: true,
    targetRoles: true,
    title: true,
    message: true,
    type: true,
    read: true,
    createdAt: true,
    updatedAt: true,
    reads: {
      where: { userId },
      select: { id: true },
      take: 1,
    },
  } satisfies Prisma.NotificationSelect;
}

function mapNotification(
  row: Prisma.NotificationGetPayload<{
    select: ReturnType<typeof buildSelectNotification>;
  }>,
): NotificationResponse {
  return {
    id: row.id,
    userId: row.userId,
    targetRoles: row.targetRoles,
    title: row.title,
    message: row.message,
    type: row.type,
    read: row.read || row.reads.length > 0,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

@Injectable()
export class NotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves the user's organization and assigned role names so notifications
   * are tenant-isolated and filtered to direct, role-targeted, or org-wide items.
   */
  async resolveUserContext(userId: string): Promise<NotificationUserContext> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        organizationId: true,
        userRoles: {
          select: {
            role: { select: { name: true } },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User organization not found');
    }

    return {
      organizationId: user.organizationId,
      roles: user.userRoles.map((ur) => ur.role.name),
    };
  }

  private buildVisibilityWhere(
    organizationId: string,
    userId: string,
    roles: string[],
  ): Prisma.NotificationWhereInput {
    return {
      organizationId,
      OR: [
        { userId },
        { userId: null, targetRoles: { isEmpty: true } },
        ...(roles.length > 0
          ? [{ userId: null, targetRoles: { hasSome: roles } }]
          : []),
      ],
    };
  }

  async findAllPaginated(
    context: NotificationUserContext,
    userId: string,
    params: { skip: number; take: number; search?: string },
  ): Promise<{ items: NotificationResponse[]; total: number }> {
    const visibilityWhere = this.buildVisibilityWhere(
      context.organizationId,
      userId,
      context.roles,
    );

    const where: Prisma.NotificationWhereInput = {
      ...visibilityWhere,
      ...(params.search
        ? {
            OR: [
              { title: { contains: params.search, mode: 'insensitive' } },
              { message: { contains: params.search, mode: 'insensitive' } },
              { type: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const select = buildSelectNotification(userId);
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        select,
        orderBy: { createdAt: 'desc' },
        skip: params.skip,
        take: params.take,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return { items: rows.map(mapNotification), total };
  }

  async findById(
    context: NotificationUserContext,
    userId: string,
    id: string,
  ): Promise<NotificationResponse | null> {
    const row = await this.prisma.notification.findFirst({
      where: {
        id,
        ...this.buildVisibilityWhere(
          context.organizationId,
          userId,
          context.roles,
        ),
      },
      select: buildSelectNotification(userId),
    });

    return row ? mapNotification(row) : null;
  }

  async createInOrg(
    organizationId: string,
    creatorUserId: string,
    dto: CreateNotificationDto,
  ): Promise<NotificationResponse> {
    const row = await this.prisma.notification.create({
      data: {
        organizationId,
        userId: dto.userId ?? null,
        targetRoles: dto.targetRoles ?? [],
        title: dto.title,
        message: dto.message,
        type: dto.type,
      },
      select: buildSelectNotification(dto.userId ?? creatorUserId),
    });

    return mapNotification(row);
  }

  async markAsRead(
    userId: string,
    id: string,
  ): Promise<NotificationResponse | null> {
    await this.prisma.notificationRead.upsert({
      where: {
        notificationId_userId: { notificationId: id, userId },
      },
      create: { notificationId: id, userId },
      update: {},
    });

    const row = await this.prisma.notification.findUnique({
      where: { id },
      select: buildSelectNotification(userId),
    });

    return row ? mapNotification(row) : null;
  }

  async markAllAsReadForUser(
    context: NotificationUserContext,
    userId: string,
  ): Promise<{ count: number }> {
    const unreadNotifications = await this.prisma.notification.findMany({
      where: {
        ...this.buildVisibilityWhere(
          context.organizationId,
          userId,
          context.roles,
        ),
        read: false,
        reads: { none: { userId } },
      },
      select: { id: true },
    });

    if (unreadNotifications.length === 0) {
      return { count: 0 };
    }

    const result = await this.prisma.notificationRead.createMany({
      data: unreadNotifications.map((n) => ({
        notificationId: n.id,
        userId,
      })),
      skipDuplicates: true,
    });

    return { count: result.count };
  }

  delete(id: string) {
    return this.prisma.notification.delete({
      where: { id },
    });
  }
}
