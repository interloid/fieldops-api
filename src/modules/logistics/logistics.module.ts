import { Module } from '@nestjs/common';
import { LogisticsService } from './logistics.service';
import { WarehousesController } from './warehouses.controller';
import { StockTransfersController } from './stock-transfers.controller';

@Module({
  controllers: [WarehousesController, StockTransfersController],
  providers: [LogisticsService],
})
export class LogisticsModule {}
