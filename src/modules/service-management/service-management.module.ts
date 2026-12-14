import { Module } from '@nestjs/common';
import { ServiceManagementService } from './service-management.service';
import { ServiceRequestsController } from './service-requests.controller';
import { PreventiveMaintenanceController } from './preventive-maintenance.controller';
import { ContractsController } from './contracts.controller';

@Module({
  controllers: [
    ServiceRequestsController,
    PreventiveMaintenanceController,
    ContractsController,
  ],
  providers: [ServiceManagementService],
})
export class ServiceManagementModule {}
