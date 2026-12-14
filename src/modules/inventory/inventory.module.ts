import { Module } from '@nestjs/common';

import { PartsController } from './controllers/parts.controller';
import { PartsService } from './services/parts.service';
import { PartsRepository } from './repositories/parts.repository';
import { InventoryController } from './controllers/inventory.controller';
import { InventoryService } from './services/inventory.service';

@Module({
  controllers: [PartsController, InventoryController],
  providers: [PartsRepository, PartsService, InventoryService],
})
export class InventoryModule {}
