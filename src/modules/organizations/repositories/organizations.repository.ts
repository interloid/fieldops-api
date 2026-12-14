import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import { CreateOrganizationDto } from '../dto/create-organization.dto';
import { UpdateOrganizationDto } from '../dto/update-organization.dto';

const selectOrganization = {
  id: true,
  name: true,
  industry: true,
  type: true,
  region: true,
  categories: true,
  logoUrl: true,
  profile: true,
  verificationStatus: true,
  verifiedAt: true,
  verificationNote: true,
  createdAt: true,
  updatedAt: true,
  locations: {
    select: {
      name: true,
      address: true,
      city: true,
      region: true,
      state: true,
      country: true,
      type: true,
    },
  },
};

@Injectable()
export class OrganizationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(status?: string) {
    return this.prisma.organization.findMany({
      where: status ? { verificationStatus: status } : undefined,
      select: selectOrganization,
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findAllPaginated(params: {
    status?: string;
    type?: string;
    skip: number;
    take: number;
    search?: string;
  }) {
    const where: Prisma.OrganizationWhereInput = {
      ...(params.status ? { verificationStatus: params.status } : {}),
      ...(params.type ? { type: params.type } : {}),
      ...(params.search
        ? {
            OR: [
              { name: { contains: params.search, mode: 'insensitive' } },
              { industry: { contains: params.search, mode: 'insensitive' } },
              { region: { contains: params.search, mode: 'insensitive' } },
              { type: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        select: selectOrganization,
        orderBy: { createdAt: 'desc' },
        skip: params.skip,
        take: params.take,
      }),
      this.prisma.organization.count({ where }),
    ]);

    return { items, total };
  }

  /** The org type for a user (used to gate platform-only actions). */
  async orgTypeForUser(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { organization: { select: { type: true } } },
    });
    return user?.organization?.type ?? null;
  }

  setVerification(id: string, status: string, note?: string) {
    return this.prisma.organization.update({
      where: { id },
      data: {
        verificationStatus: status,
        verifiedAt: status === 'verified' ? new Date() : null,
        verificationNote: note ?? null,
      },
      select: selectOrganization,
    });
  }

  findById(id: string) {
    return this.prisma.organization.findUnique({
      select: selectOrganization,
      where: {
        id: id,
      },
    });
  }

  async findByUserId(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        organization: {
          select: selectOrganization,
        },
      },
    });

    return user?.organization ?? null;
  }

  async getUserOrgContext(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        organizationId: true,
        isOrgAdmin: true,
        organization: {
          select: {
            id: true,
            type: true,
          },
        },
      },
    });
  }

  create(dto: CreateOrganizationDto) {
    const { profile, ...rest } = dto;
    return this.prisma.organization.create({
      data: {
        ...rest,
        ...(profile !== undefined
          ? { profile: profile as Prisma.InputJsonValue }
          : {}),
      },
      select: selectOrganization,
    });
  }

  async update(id: string, dto: UpdateOrganizationDto) {
    const { profile, ...rest } = dto;
    return this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.update({
        where: {
          id: id,
        },
        data: {
          ...rest,
          ...(profile !== undefined
            ? { profile: profile as Prisma.InputJsonValue }
            : {}),
        },
        select: selectOrganization,
      });

      if (dto.name || dto.industry) {
        await tx.customer.updateMany({
          where: { organizationId: id },
          data: {
            ...(dto.name ? { name: dto.name } : {}),
            ...(dto.industry ? { industry: dto.industry } : {}),
          },
        });
      }

      if (dto.name) {
        await tx.operator.updateMany({
          where: { organizationId: id },
          data: { name: dto.name },
        });
      }

      return org;
    });
  }

  async updateProfile(id: string, profile: Record<string, unknown>) {
    const existing = await this.prisma.organization.findUnique({
      where: { id },
      select: { profile: true },
    });
    const currentProfile =
      existing?.profile &&
      typeof existing.profile === 'object' &&
      !Array.isArray(existing.profile)
        ? (existing.profile as Record<string, unknown>)
        : {};
    const mergedProfile = { ...currentProfile, ...profile };
    const industry =
      typeof mergedProfile.industry === 'string'
        ? mergedProfile.industry
        : undefined;

    return this.prisma.organization.update({
      where: { id },
      data: {
        profile: mergedProfile as Prisma.InputJsonValue,
        ...(industry ? { industry } : {}),
      },
      select: selectOrganization,
    });
  }

  delete(id: string) {
    return this.prisma.organization.delete({
      where: {
        id: id,
      },
    });
  }
}
