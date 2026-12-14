import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import type { AuthUser } from 'src/modules/auth/interfaces/auth-user.interface';
import { InventoryService } from '../services/inventory.service';
import {
  AdjustInventoryDto,
  QueryInventoryDto,
  QueryMovementsDto,
} from '../dto/inventory.dto';

@Controller()
@UseGuards(JwtAuthGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('inventory')
  findAll(@CurrentUser() user: AuthUser, @Query() query: QueryInventoryDto) {
    return this.inventoryService.findAll(user.userId, query);
  }

  @Get('warehouses/:id/inventory')
  findByWarehouse(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: QueryInventoryDto,
  ) {
    return this.inventoryService.findByWarehouse(user.userId, id, query);
  }

  @Post('inventory/adjust')
  adjust(@CurrentUser() user: AuthUser, @Body() dto: AdjustInventoryDto) {
    return this.inventoryService.adjust(user.userId, dto);
  }

  @Get('inventory/movements')
  getMovements(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryMovementsDto,
  ) {
    return this.inventoryService.getMovements(user.userId, query);
  }
}
