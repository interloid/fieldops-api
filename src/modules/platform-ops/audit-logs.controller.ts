import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { RolesGaurd } from 'src/modules/auth/guards/roles.guard';
import { Roles } from 'src/modules/auth/decorators/roles.decorator';
import { RoleEnum } from 'src/modules/auth/enums/role.enum';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import type { AuthUser } from 'src/modules/auth/interfaces/auth-user.interface';
import { PlatformOpsService } from './platform-ops.service';
import { CreateAuditLogDto } from './dto/platform-ops.dto';

@Controller('audit-logs')
@UseGuards(JwtAuthGuard, RolesGaurd)
@Roles(RoleEnum.ADMIN)
export class AuditLogsController {
  constructor(private readonly service: PlatformOpsService) {}

  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query('severity') severity?: string,
    @Query('entityType') entityType?: string,
    @Query('search') search?: string,
  ) {
    return this.service.listAuditLogs(user.userId, {
      severity,
      entityType,
      search,
    });
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateAuditLogDto) {
    return this.service.createAuditLog(user.userId, dto);
  }
}
