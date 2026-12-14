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
  CreateRoleMatrixDto,
  UpdateRoleMatrixDto,
} from './dto/platform-ops.dto';

@Controller('roles-permissions')
@UseGuards(JwtAuthGuard, RolesGaurd)
@Roles(RoleEnum.ADMIN)
export class RolesPermissionsController {
  constructor(private readonly service: PlatformOpsService) {}

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.service.listRoles(user.userId);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateRoleMatrixDto) {
    return this.service.createRole(user.userId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleMatrixDto,
  ) {
    return this.service.updateRole(user.userId, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteRole(user.userId, id);
  }
}
