import { Module } from '@nestjs/common';
import { PlatformOpsService } from './platform-ops.service';
import { RolesPermissionsController } from './roles-permissions.controller';
import { IntegrationsController } from './integrations.controller';
import { AuditLogsController } from './audit-logs.controller';
import { ReportsController } from './reports.controller';

@Module({
  controllers: [
    RolesPermissionsController,
    IntegrationsController,
    AuditLogsController,
    ReportsController,
  ],
  providers: [PlatformOpsService],
})
export class PlatformOpsModule {}
