import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import { CreatePartDto } from '../dto/create-part.dto';
import { UpdatePartDto } from '../dto/update-part.dto';

const selectPart = {
  id: true,
  name: true,
  sku: true,
  category: true,
  location: true,
  quantity: true,
  reorderLevel: true,
  unitPrice: true,
  supplier: true,
  createdAt: true,
  updatedAt: true,
};

@Injectable()
export class PartsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves the organization the user belongs to. Every query is scoped to
   * this organization so tenants never see each other's records.
   */
  async resolveOrganizationId(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { organizationId: true },
    });

    if (!user) {
      throw new NotFoundException('User organization not found');
    }

    return user.organizationId;
  }

  async findAll(userId: string) {
    const organizationId = await this.resolveOrganizationId(userId);

    return this.prisma.part.findMany({
      where: { organizationId },
      select: selectPart,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findAllPaginated(
    organizationId: string,
    params: { skip: number; take: number; search?: string },
  ) {
    const where: Prisma.PartWhereInput = {
      organizationId,
      ...(params.search
        ? {
            OR: [
              { name: { contains: params.search, mode: 'insensitive' } },
              { sku: { contains: params.search, mode: 'insensitive' } },
              { category: { contains: params.search, mode: 'insensitive' } },
              { location: { contains: params.search, mode: 'insensitive' } },
              { supplier: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.part.findMany({
        where,
        select: selectPart,
        orderBy: { createdAt: 'desc' },
        skip: params.skip,
        take: params.take,
      }),
      this.prisma.part.count({ where }),
    ]);

    return { items, total };
  }

  async findById(userId: string, id: string) {
    const organizationId = await this.resolveOrganizationId(userId);

    return this.findByIdInOrg(organizationId, id);
  }

  findByIdInOrg(organizationId: string, id: string) {
    return this.prisma.part.findFirst({
      where: { id, organizationId },
      select: selectPart,
    });
  }

  async create(userId: string, dto: CreatePartDto) {
    const organizationId = await this.resolveOrganizationId(userId);

    return this.createInOrg(organizationId, dto);
  }

  createInOrg(organizationId: string, dto: CreatePartDto) {
    return this.prisma.part.create({
      data: { ...dto, organizationId },
      select: selectPart,
    });
  }

  update(id: string, dto: UpdatePartDto) {
    return this.prisma.part.update({
      where: { id },
      data: dto,
      select: selectPart,
    });
  }

  updateQuantity(id: string, quantity: number) {
    return this.prisma.part.update({
      where: { id },
      data: { quantity },
      select: selectPart,
    });
  }

  delete(id: string) {
    return this.prisma.part.delete({
      where: { id },
    });
  }
}
