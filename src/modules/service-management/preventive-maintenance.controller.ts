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
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import type { AuthUser } from 'src/modules/auth/interfaces/auth-user.interface';
import { ServiceManagementService } from './service-management.service';
import {
  CreateMaintenancePlanDto,
  UpdateMaintenancePlanDto,
} from './dto/service-management.dto';

@Controller('preventive-maintenance')
@UseGuards(JwtAuthGuard)
export class PreventiveMaintenanceController {
  constructor(private readonly service: ServiceManagementService) {}

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.service.listMaintenancePlans(user.userId);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateMaintenancePlanDto) {
    return this.service.createMaintenancePlan(user.userId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMaintenancePlanDto,
  ) {
    return this.service.updateMaintenancePlan(user.userId, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteMaintenancePlan(user.userId, id);
  }
}
