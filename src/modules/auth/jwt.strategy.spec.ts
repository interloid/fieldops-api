import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MemoryCacheProvider } from 'src/core/cache/providers/memory-cache.provider';
import { CacheService } from 'src/core/cache/services/cache.service';
import { PrismaService } from 'src/core/database/prisma.service';
import { JwtStrategy } from './strategies/jwt.strategy';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let prisma: { user: { findUnique: jest.Mock } };
  let cacheService: CacheService;

  beforeEach(() => {
    cacheService = new CacheService(new MemoryCacheProvider());
    prisma = {
      user: {
        findUnique: jest.fn(),
      },
    };
    const configService = {
      getOrThrow: jest.fn().mockReturnValue('test-secret'),
    } as unknown as ConfigService;

    strategy = new JwtStrategy(
      configService,
      prisma as unknown as PrismaService,
      cacheService,
    );
  });

  it('caches authenticated user lookups across repeated requests', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u-1',
      email: 'a@b.com',
      tokenVersion: 1,
      isActive: true,
    });

    const payload = {
      sub: 'u-1',
      email: 'a@b.com',
      roles: ['Admin'],
      tokenVersion: 1,
    };

    const first = await strategy.validate(payload);
    const second = await strategy.validate(payload);

    expect(first).toEqual({
      userId: 'u-1',
      email: 'a@b.com',
      roles: ['Admin'],
      tokenVersion: 1,
    });
    expect(second).toEqual(first);
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(1);
  });

  it('rejects inactive users and mismatched tokenVersion', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u-2',
      email: 'inactive@b.com',
      tokenVersion: 1,
      isActive: false,
    });

    await expect(
      strategy.validate({
        sub: 'u-2',
        email: 'inactive@b.com',
        roles: ['Admin'],
        tokenVersion: 1,
      }),
    ).rejects.toThrow(UnauthorizedException);

    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u-3',
      email: 'revoked@b.com',
      tokenVersion: 2,
      isActive: true,
    });

    await expect(
      strategy.validate({
        sub: 'u-3',
        email: 'revoked@b.com',
        roles: ['Admin'],
        tokenVersion: 1,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
