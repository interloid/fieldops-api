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
  buildDefaultPermissions,
  TENANT_VISIBLE_SYSTEM_ROLE_NAMES,
  type RolePermissionEntry,
} from './constants/roles.constants';
import {
  CreateRoleDto,
  UpdateRoleDto,
  UpdateRolePermissionsDto,
} from './dto/role.dto';

@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
  ) {}

  private async resolveOrgContext(
    userId: string,
  ): Promise<{ organizationId: string; orgType: string }> {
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
    return {
      organizationId: user.organizationId,
      orgType: user.organization?.type ?? 'customer',
    };
  }

  private async invalidateCache(
    organizationId: string,
    isVisibleToAll = false,
  ) {
    const prefix = isVisibleToAll
      ? `${CACHE_PREFIX.ROLES}list:`
      : `${CACHE_PREFIX.ROLES}list:${organizationId}`;
    await this.cacheService.delByPrefix(prefix);
  }

  private mapRole(
    row: {
      id: string;
      roleName: string;
      description: string | null;
      isSystem: boolean;
      isVisibleToAll: boolean;
      permissions: Prisma.JsonValue;
      createdAt: Date;
      updatedAt: Date;
    },
    usersCount = 0,
  ) {
    return {
      id: row.id,
      name: row.roleName,
      description: row.description,
      isSystem: row.isSystem,
      isVisibleToAll: row.isVisibleToAll,
      usersCount,
      permissions: row.permissions,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async findAll(userId: string) {
    const { organizationId, orgType } = await this.resolveOrgContext(userId);
    const cacheKey = `${CACHE_PREFIX.ROLES}list:${organizationId}`;

    return this.cacheService.getOrSet(
      cacheKey,
      async () => {
        const [matrices, userRoles] = await Promise.all([
          this.prisma.rolePermissionMatrix.findMany({
            where: {
              OR: [{ organizationId }, { isVisibleToAll: true }],
            },
            orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }],
          }),
          this.prisma.userRole.findMany({
            where: { user: { organizationId } },
            select: { role: { select: { name: true } } },
          }),
        ]);

        const isRestrictedTenant =
          orgType === 'customer' || orgType === 'operator';
        const filtered = isRestrictedTenant
          ? matrices.filter((m) => {
              if (!m.isSystem) return true;
              if (m.isVisibleToAll) return true;
              return TENANT_VISIBLE_SYSTEM_ROLE_NAMES.has(
                m.roleName.toLowerCase(),
              );
            })
          : matrices;

        const countsByName = new Map<string, number>();
        for (const ur of userRoles) {
          const key = ur.role.name.toLowerCase();
          countsByName.set(key, (countsByName.get(key) ?? 0) + 1);
        }

        return filtered.map((m) =>
          this.mapRole(m, countsByName.get(m.roleName.toLowerCase()) ?? 0),
        );
      },
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async create(userId: string, dto: CreateRoleDto) {
    const { organizationId, orgType } = await this.resolveOrgContext(userId);
    const roleName = dto.name.trim();
    const isVisibleToAll =
      orgType === 'platform' ? Boolean(dto.isVisibleToAll) : false;
    const permissions: RolePermissionEntry[] =
      dto.permissions && dto.permissions.length > 0
        ? dto.permissions
        : buildDefaultPermissions(false);

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.role.upsert({
        where: { name: roleName },
        create: {
          name: roleName,
          description: dto.description ?? null,
          showForCustomer: Boolean(dto.showForCustomer),
          showForOperator: Boolean(dto.showForOperator),
          platformAdminOnly:
            dto.platformAdminOnly ??
            (!dto.showForCustomer && !dto.showForOperator && !isVisibleToAll),
        },
        update: {
          ...(dto.showForCustomer !== undefined
            ? { showForCustomer: dto.showForCustomer }
            : {}),
          ...(dto.showForOperator !== undefined
            ? { showForOperator: dto.showForOperator }
            : {}),
          ...(dto.platformAdminOnly !== undefined
            ? { platformAdminOnly: dto.platformAdminOnly }
            : {}),
        },
      });

      return tx.rolePermissionMatrix.create({
        data: {
          organizationId,
          roleName,
          description: dto.description ?? null,
          isSystem: false,
          isVisibleToAll,
          permissions: permissions as unknown as Prisma.InputJsonValue,
        },
      });
    });

    await this.invalidateCache(organizationId, isVisibleToAll);
    return this.mapRole(created, 0);
  }

  async update(userId: string, id: string, dto: UpdateRoleDto) {
    const { organizationId, orgType } = await this.resolveOrgContext(userId);
    const existing = await this.prisma.rolePermissionMatrix.findFirst({
      where: { id, organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Role not found');
    }
    if (existing.isSystem && dto.name && dto.name !== existing.roleName) {
      throw new BadRequestException('System role names cannot be modified');
    }

    const nextVisibleToAll =
      orgType === 'platform' && dto.isVisibleToAll !== undefined
        ? dto.isVisibleToAll
        : existing.isVisibleToAll;

    const updated = await this.prisma.rolePermissionMatrix.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { roleName: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(orgType === 'platform' && dto.isVisibleToAll !== undefined
          ? { isVisibleToAll: nextVisibleToAll }
          : {}),
      },
    });

    if (
      dto.showForCustomer !== undefined ||
      dto.showForOperator !== undefined ||
      dto.platformAdminOnly !== undefined
    ) {
      await this.prisma.role.updateMany({
        where: { name: existing.roleName },
        data: {
          ...(dto.showForCustomer !== undefined
            ? { showForCustomer: dto.showForCustomer }
            : {}),
          ...(dto.showForOperator !== undefined
            ? { showForOperator: dto.showForOperator }
            : {}),
          ...(dto.platformAdminOnly !== undefined
            ? { platformAdminOnly: dto.platformAdminOnly }
            : {}),
        },
      });
    }

    await this.invalidateCache(
      organizationId,
      existing.isVisibleToAll || nextVisibleToAll,
    );
    return this.mapRole(updated);
  }

  async updatePermissions(
    userId: string,
    id: string,
    dto: UpdateRolePermissionsDto,
  ) {
    const { organizationId } = await this.resolveOrgContext(userId);
    const existing = await this.prisma.rolePermissionMatrix.findFirst({
      where: { id, organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Role not found');
    }

    const updated = await this.prisma.rolePermissionMatrix.update({
      where: { id },
      data: {
        permissions: dto.permissions as unknown as Prisma.InputJsonValue,
      },
    });

    await this.invalidateCache(organizationId, existing.isVisibleToAll);
    return this.mapRole(updated);
  }

  async resetDefaults(userId: string, id: string) {
    const { organizationId } = await this.resolveOrgContext(userId);
    const existing = await this.prisma.rolePermissionMatrix.findFirst({
      where: { id, organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Role not found');
    }

    const isAdmin = existing.roleName.toLowerCase().includes('admin');
    const defaults = buildDefaultPermissions(isAdmin);

    const updated = await this.prisma.rolePermissionMatrix.update({
      where: { id },
      data: {
        permissions: defaults as unknown as Prisma.InputJsonValue,
      },
    });

    await this.invalidateCache(organizationId, existing.isVisibleToAll);
    return this.mapRole(updated);
  }

  async remove(userId: string, id: string) {
    const { organizationId } = await this.resolveOrgContext(userId);
    const existing = await this.prisma.rolePermissionMatrix.findFirst({
      where: { id, organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Role not found');
    }
    if (existing.isSystem) {
      throw new BadRequestException('System roles cannot be deleted');
    }

    await this.prisma.rolePermissionMatrix.delete({ where: { id } });
    await this.invalidateCache(organizationId, existing.isVisibleToAll);
    return { deleted: true };
  }
}
