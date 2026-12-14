import { Injectable } from '@nestjs/common';

import { CacheService } from 'src/core/cache/services/cache.service';
import {
  CACHE_PREFIX,
  CACHE_TTL,
} from 'src/core/cache/constants/cache-keys.constants';
import { SkillsRepository } from '../repositories/skills.repository';
import { CreateSkillDto } from '../dto/create-skill.dto';
import { SkillResponse } from '../responses/skill.response';

@Injectable()
export class SkillsService {
  constructor(
    private readonly skillsRepository: SkillsRepository,
    private readonly cacheService: CacheService,
  ) {}

  async findAll(userId: string): Promise<SkillResponse[]> {
    const scope = await this.skillsRepository.resolveVisibleOrgIds(userId);
    const scopeKey = scope === 'all' ? 'all' : scope.slice().sort().join(',');
    const cacheKey = this.cacheService.buildKey(
      `${CACHE_PREFIX.SKILLS}list`,
      scopeKey,
    );

    return this.cacheService.getOrSet(
      cacheKey,
      () => this.skillsRepository.findAllByScope(scope),
      CACHE_TTL.SKILLS,
    );
  }

  async create(userId: string, dto: CreateSkillDto): Promise<SkillResponse> {
    const created = await this.skillsRepository.create(userId, dto.name);
    await this.cacheService.delByPrefix(CACHE_PREFIX.SKILLS);
    return created;
  }

  async delete(userId: string, identifier: string): Promise<void> {
    await this.skillsRepository.delete(userId, identifier);
    await this.cacheService.delByPrefix(CACHE_PREFIX.SKILLS);
  }
}
