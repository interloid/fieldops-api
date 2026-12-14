import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { RolesGaurd } from 'src/modules/auth/guards/roles.guard';
import { Roles } from 'src/modules/auth/decorators/roles.decorator';
import { RoleEnum } from 'src/modules/auth/enums/role.enum';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import type { AuthUser } from 'src/modules/auth/interfaces/auth-user.interface';
import { PlatformOpsService } from './platform-ops.service';
import {
  CreateWebhookDto,
  UpdateIntegrationConnectorDto,
  UpdateWebhookDto,
  UpsertIntegrationConnectorDto,
} from './dto/platform-ops.dto';

@Controller('integrations')
@UseGuards(JwtAuthGuard, RolesGaurd)
@Roles(RoleEnum.ADMIN)
export class IntegrationsController {
  constructor(private readonly service: PlatformOpsService) {}

  @Get()
  listConnectors(@CurrentUser() user: AuthUser) {
    return this.service.listConnectors(user.userId);
  }

  @Post()
  upsertConnector(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpsertIntegrationConnectorDto,
  ) {
    return this.service.upsertConnector(user.userId, dto);
  }

  @Get('webhooks')
  listWebhooks(@CurrentUser() user: AuthUser) {
    return this.service.listWebhooks(user.userId);
  }

  @Post('webhooks')
  createWebhook(@CurrentUser() user: AuthUser, @Body() dto: CreateWebhookDto) {
    return this.service.createWebhook(user.userId, dto);
  }

  @Patch('webhooks/:id')
  updateWebhook(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWebhookDto,
  ) {
    return this.service.updateWebhook(user.userId, id, dto);
  }

  @Delete('webhooks/:id')
  removeWebhook(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteWebhook(user.userId, id);
  }

  @Patch(':id')
  updateConnector(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIntegrationConnectorDto,
  ) {
    return this.service.updateConnector(user.userId, id, dto);
  }

  @Delete(':id')
  removeConnector(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteConnector(user.userId, id);
  }
}
