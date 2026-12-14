import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/core/database/prisma.module';
import { StorageModule } from 'src/core/storage/storage.module';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [PrismaModule, StorageModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
