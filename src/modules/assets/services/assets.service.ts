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
import { CloudFrontSignerService } from 'src/core/storage/services/cloudfront-signer.service';
import { AssetsRepository } from '../repositories/assets.repository';
import { AssetResponse } from '../responses/asset.response';
import { CreateAssetDto } from '../dto/create-asset.dto';
import { UpdateAssetDto } from '../dto/update-asset.dto';
import { ASSET_MESSAGES } from '../constants/asset.constants';

@Injectable()
export class AssetsService {
  constructor(
    private readonly assetsRepository: AssetsRepository,
    private readonly cloudFrontSigner: CloudFrontSignerService,
    private readonly cacheService: CacheService,
  ) {}

  private signAsset<
    T extends {
      photoKey?: string | null;
      photoUrl?: string | null;
      attachments?: any[];
    },
  >(asset: T): T {
    const rawPhoto = asset.photoKey || asset.photoUrl;
    const photoUrl = rawPhoto
      ? rawPhoto.startsWith('data:')
        ? rawPhoto
        : this.cloudFrontSigner.getSignedUrl(rawPhoto)
      : null;

    const attachments = asset.attachments
      ? this.cloudFrontSigner.signAttachments(asset.attachments)
      : undefined;

    return {
      ...asset,
      photoUrl,
      ...(attachments ? { attachments } : {}),
    };
  }

  private async invalidateCaches(includeWorkOrders = false) {
    if (includeWorkOrders) {
      await this.cacheService.delByPrefix(
        CACHE_PREFIX.ASSETS,
        CACHE_PREFIX.WORK_ORDERS,
      );
      return;
    }
    await this.cacheService.delByPrefix(CACHE_PREFIX.ASSETS);
  }

  async findAll(
    userId: string,
    query?: PaginationParams,
    includes?: string[],
  ): Promise<PaginatedResult<AssetResponse>> {
    const { scope, scopeKey } =
      await this.assetsRepository.resolveReadScope(userId);
    const { page, limit, skip, take, search } = normalizePagination(query);
    const hash = this.cacheService.hashParams({
      page,
      limit,
      search,
      includes: includes ?? [],
    });
    const cacheKey = `${CACHE_PREFIX.ASSETS}list:${scopeKey}:${hash}`;

    const { items, total } = await this.cacheService.getOrSet(
      cacheKey,
      () =>
        this.assetsRepository.findAllPaginated(
          scope,
          { skip, take, search },
          includes,
        ),
      CACHE_TTL.LIST_DEFAULT,
    );

    return buildPaginatedResult(
      items.map((a) => this.signAsset(a) as unknown as AssetResponse),
      total,
      page,
      limit,
    );
  }

  async findById(
    userId: string,
    id: string,
    includes?: string[],
  ): Promise<AssetResponse> {
    const { scope, scopeKey } =
      await this.assetsRepository.resolveReadScope(userId);
    const hash = this.cacheService.hashParams({ includes: includes ?? [] });
    const cacheKey = `${CACHE_PREFIX.ASSETS}item:${scopeKey}:${id}:${hash}`;

    const asset = await this.cacheService.getOrSet(
      cacheKey,
      () => this.assetsRepository.findByIdWithScope(scope, id, includes),
      CACHE_TTL.DETAIL_DEFAULT,
    );

    if (!asset) {
      throw new NotFoundException(ASSET_MESSAGES.NOT_FOUND);
    }

    return this.signAsset(asset as any);
  }

  async create(userId: string, dto: CreateAssetDto) {
    const asset = await this.assetsRepository.create(userId, dto);
    await this.invalidateCaches();
    return this.signAsset(asset);
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateAssetDto,
  ): Promise<AssetResponse> {
    await this.findById(userId, id);

    const asset = await this.assetsRepository.update(id, dto);
    await this.invalidateCaches(true);
    return this.signAsset(asset);
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findById(userId, id);

    await this.assetsRepository.delete(id);
    await this.invalidateCaches(true);
  }
}
