import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import { CreateOperatorDto } from '../dto/create-operator.dto';
import { UpdateOperatorDto } from '../dto/update-operator.dto';
import { CreateServiceAreaDto } from '../dto/create-service-area.dto';

const selectServiceArea = {
  id: true,
  operatorId: true,
  category: true,
  region: true,
  postalPrefix: true,
  lat: true,
  lng: true,
  radiusKm: true,
};

const selectOperator = {
  id: true,
  name: true,
  categories: true,
  status: true,
  contactName: true,
  email: true,
  phone: true,
  rating: true,
  region: true,
  tenantOrganizationId: true,
  serviceAreas: {
    select: selectServiceArea,
    orderBy: { id: 'asc' as const },
  },
  createdAt: true,
  updatedAt: true,
};

@Injectable()
export class OperatorsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolves the caller's organization so every query stays tenant-scoped. */
  async resolveOrganizationId(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { organizationId: true },
    });
    if (!user) throw new NotFoundException('User organization not found');
    return user.organizationId;
  }

  async findAll(userId: string) {
    const organizationId = await this.resolveOrganizationId(userId);
    return this.prisma.operator.findMany({
      where: { organizationId },
      select: selectOperator,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findAllPaginated(
    organizationId: string,
    params: { skip: number; take: number; search?: string },
  ) {
    const where: Prisma.OperatorWhereInput = {
      organizationId,
      ...(params.search
        ? {
            OR: [
              { name: { contains: params.search, mode: 'insensitive' } },
              { contactName: { contains: params.search, mode: 'insensitive' } },
              { email: { contains: params.search, mode: 'insensitive' } },
              { region: { contains: params.search, mode: 'insensitive' } },
              { status: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.operator.findMany({
        where,
        select: selectOperator,
        orderBy: { createdAt: 'desc' },
        skip: params.skip,
        take: params.take,
      }),
      this.prisma.operator.count({ where }),
    ]);

    return { items, total };
  }

  async findById(userId: string, id: string) {
    const organizationId = await this.resolveOrganizationId(userId);
    return this.findByIdInOrg(organizationId, id);
  }

  findByIdInOrg(organizationId: string, id: string) {
    return this.prisma.operator.findFirst({
      where: { id, organizationId },
      select: selectOperator,
    });
  }

  async create(userId: string, dto: CreateOperatorDto) {
    const organizationId = await this.resolveOrganizationId(userId);
    return this.createInOrg(organizationId, dto);
  }

  createInOrg(organizationId: string, dto: CreateOperatorDto) {
    return this.prisma.operator.create({
      data: { ...dto, organizationId },
      select: selectOperator,
    });
  }

  update(id: string, dto: UpdateOperatorDto) {
    return this.prisma.operator.update({
      where: { id },
      data: dto,
      select: selectOperator,
    });
  }

  delete(id: string) {
    return this.prisma.operator.delete({ where: { id } });
  }

  /** Confirms the operator is in the caller's org; returns null otherwise. */
  async findOperatorInOrg(userId: string, operatorId: string) {
    const organizationId = await this.resolveOrganizationId(userId);
    return this.prisma.operator.findFirst({
      where: { id: operatorId, organizationId },
      select: { id: true, organizationId: true },
    });
  }

  createServiceArea(
    organizationId: string,
    operatorId: string,
    dto: CreateServiceAreaDto,
  ) {
    return this.prisma.serviceArea.create({
      data: { ...dto, operatorId, organizationId },
      select: selectServiceArea,
    });
  }

  async findServiceAreaInOrg(userId: string, areaId: string) {
    const organizationId = await this.resolveOrganizationId(userId);
    return this.prisma.serviceArea.findFirst({
      where: { id: areaId, organizationId },
      select: { id: true },
    });
  }

  deleteServiceArea(id: string) {
    return this.prisma.serviceArea.delete({ where: { id } });
  }
}
