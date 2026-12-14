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
import { LogisticsService } from './logistics.service';
import {
  CreateStockTransferDto,
  UpdateStockTransferDto,
} from './dto/logistics.dto';

@Controller('stock-transfers')
@UseGuards(JwtAuthGuard)
export class StockTransfersController {
  constructor(private readonly logisticsService: LogisticsService) {}

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.logisticsService.listStockTransfers(user.userId);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateStockTransferDto) {
    return this.logisticsService.createStockTransfer(user.userId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStockTransferDto,
  ) {
    return this.logisticsService.updateStockTransfer(user.userId, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.logisticsService.deleteStockTransfer(user.userId, id);
  }
}
