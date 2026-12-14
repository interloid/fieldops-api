import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import configuration from './core/config/configuration';
import jwtConfig from './core/config/jwt.config';
import redisConfig from './core/config/redis.config';
import { PrismaModule } from './core/database/prisma.module';
import { CacheModule } from './core/cache/cache.module';
import { AuthModule } from './modules/auth/auth.module';
import { UserModule } from './modules/users/users.module';
import { OrganizationModule } from './modules/organizations/organizations.module';
import { LocationModule } from './modules/locations/locations.module';
import { OperatorModule } from './modules/operators/operators.module';
import { CustomerModule } from './modules/customers/customers.module';
import { TechnicianModule } from './modules/technicians/technicians.module';
import { AssetModule } from './modules/assets/assets.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { WorkOrderModule } from './modules/work-orders/work-orders.module';
import { SlaModule } from './modules/sla/sla.module';
import { ServiceCaseModule } from './modules/service-cases/service-cases.module';
import { NotificationModule } from './modules/notifications/notifications.module';
import { EmailModule } from './core/email/email.module';
import { StorageModule } from './core/storage/storage.module';
import { UploadModule } from './modules/uploads/uploads.module';
import { AttachmentsModule } from './modules/attachments/attachments.module';
import { TableViewsModule } from './modules/table-views/table-views.module';
import { SkillsModule } from './modules/skills/skills.module';
import { LogisticsModule } from './modules/logistics/logistics.module';
import { ServiceManagementModule } from './modules/service-management/service-management.module';
import { CommercialModule } from './modules/commercial/commercial.module';
import { PlatformOpsModule } from './modules/platform-ops/platform-ops.module';
import { RolesModule } from './modules/roles/roles.module';
import { ReportsModule } from './modules/reports/reports.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration, jwtConfig, redisConfig],
    }),
    PrismaModule,
    CacheModule,
    StorageModule,
    AuthModule,
    UserModule,
    OrganizationModule,
    LocationModule,
    OperatorModule,
    CustomerModule,
    TechnicianModule,
    AssetModule,
    InventoryModule,
    WorkOrderModule,
    SlaModule,
    ServiceCaseModule,
    NotificationModule,
    EmailModule,
    UploadModule,
    AttachmentsModule,
    TableViewsModule,
    SkillsModule,
    RolesModule,
    ReportsModule,
    HealthModule,
    LogisticsModule,
    ServiceManagementModule,
    CommercialModule,
    PlatformOpsModule,
  ],
})
export class AppModule {}
