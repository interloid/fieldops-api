import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import { CreateAssetDto } from '../dto/create-asset.dto';
import { UpdateAssetDto } from '../dto/update-asset.dto';

const baseAssetFields = {
  id: true,
  name: true,
  serial: true,
  customerId: true,
  health: true,
  warranty: true,
  status: true,
  category: true,
  manufacturer: true,
  model: true,
  location: true,
  purchaseDate: true,
  lastServiceDate: true,
  nextServiceDate: true,
  notes: true,
  photoUrl: true,
  photoKey: true,
  locationId: true,
  deliveryPointId: true,
  createdAt: true,
  updatedAt: true,
};

export function buildSelectAsset(includes: string[] = []) {
  const inc = new Set(includes.map((i) => i.toLowerCase()));

  return {
    ...baseAssetFields,
    customer: inc.has('customer')
      ? {
          select: {
            id: true,
            name: true,
            contactName: true,
            email: true,
            phone: true,
            industry: true,
            contractType: true,
            status: true,
            city: true,
            address: true,
          },
        }
      : { select: { name: true } },
    site: inc.has('site') || inc.has('location')
      ? {
          select: {
            id: true,
            name: true,
            address: true,
            city: true,
            state: true,
            postalCode: true,
            country: true,
            lat: true,
            lng: true,
          },
        }
      : { select: { name: true } },
    deliveryPoint: inc.has('deliverypoint')
      ? {
          select: {
            id: true,
            name: true,
            locationId: true,
          },
        }
      : { select: { name: true } },
    ...(inc.has('workorders') || inc.has('work_orders')
      ? {
          workOrders: {
            select: {
              id: true,
              workOrderNo: true,
              status: true,
              priority: true,
              due: true,
              scheduledDate: true,
            },
            orderBy: { createdAt: 'desc' as const },
          },
        }
      : {}),
    attachments: true,
  };
}

const selectAsset = buildSelectAsset([]);

@Injectable()
export class AssetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves the organization the user belongs to. Every query is scoped to
   * this organization so tenants never see each other's records.
   */
  private async resolveOrganizationId(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { organizationId: true },
    });

    if (!user) {
      throw new NotFoundException('User organization not found');
    }

    return user.organizationId;
  }

  /**
   * Read scope: platform staff (FieldOps) see every tenant's assets; a
   * customer/operator tenant only sees its own org's assets.
   */
  async resolveReadScope(
    userId: string,
  ): Promise<{ scope: { organizationId?: string }; scopeKey: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        organizationId: true,
        organization: { select: { type: true } },
      },
    });
    if (!user) throw new NotFoundException('User organization not found');
    return user.organization?.type === 'platform'
      ? { scope: {}, scopeKey: 'platform' }
      : {
          scope: { organizationId: user.organizationId },
          scopeKey: `org:${user.organizationId}`,
        };
  }

  private async orgScope(userId: string): Promise<{ organizationId?: string }> {
    const { scope } = await this.resolveReadScope(userId);
    return scope;
  }

  async findAll(userId: string, includes?: string[]) {
    const scope = await this.orgScope(userId);

    return this.prisma.asset.findMany({
      where: scope,
      select: buildSelectAsset(includes),
      orderBy: { createdAt: 'desc' },
    });
  }

  async findAllPaginated(
    scope: { organizationId?: string },
    params: { skip: number; take: number; search?: string },
    includes?: string[],
  ) {
    const where: Prisma.AssetWhereInput = {
      ...scope,
      ...(params.search
        ? {
            OR: [
              { assetNo: { contains: params.search, mode: 'insensitive' } },
              { name: { contains: params.search, mode: 'insensitive' } },
              { serial: { contains: params.search, mode: 'insensitive' } },
              { category: { contains: params.search, mode: 'insensitive' } },
              { manufacturer: { contains: params.search, mode: 'insensitive' } },
              { model: { contains: params.search, mode: 'insensitive' } },
              { location: { contains: params.search, mode: 'insensitive' } },
              { status: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.asset.findMany({
        where,
        select: buildSelectAsset(includes),
        orderBy: { createdAt: 'desc' },
        skip: params.skip,
        take: params.take,
      }),
      this.prisma.asset.count({ where }),
    ]);

    return { items, total };
  }

  async findById(userId: string, id: string, includes?: string[]) {
    const scope = await this.orgScope(userId);

    return this.findByIdWithScope(scope, id, includes);
  }

  findByIdWithScope(
    scope: { organizationId?: string },
    id: string,
    includes?: string[],
  ) {
    return this.prisma.asset.findFirst({
      where: { id, ...scope },
      select: buildSelectAsset(includes),
    });
  }

  async create(userId: string, dto: CreateAssetDto) {
    const organizationId = await this.resolveOrganizationId(userId);

    return this.prisma.asset.create({
      data: { ...dto, organizationId },
      select: selectAsset,
    });
  }

  update(id: string, dto: UpdateAssetDto) {
    return this.prisma.asset.update({
      where: { id },
      data: dto,
      select: selectAsset,
    });
  }

  delete(id: string) {
    return this.prisma.asset.delete({
      where: { id },
    });
  }
}
