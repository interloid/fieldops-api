import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

const CONNECTOR_STATUSES = ['Connected', 'Available'] as const;
const AUDIT_SEVERITIES = ['Info', 'Warning', 'Critical'] as const;

export class CreateRoleMatrixDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  roleName: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isSystem?: boolean;

  @IsObject()
  permissions: Record<string, unknown>;
}

export class UpdateRoleMatrixDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  roleName?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsObject()
  permissions?: Record<string, unknown>;
}

export class UpsertIntegrationConnectorDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  key: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsOptional()
  @IsString()
  @IsIn(CONNECTOR_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  endpointUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  apiKeyMasked?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  syncFrequency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  lastSyncAt?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  eventsProcessed?: number;
}

export class UpdateIntegrationConnectorDto {
  @IsOptional()
  @IsString()
  @IsIn(CONNECTOR_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  endpointUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  apiKeyMasked?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  syncFrequency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  lastSyncAt?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  eventsProcessed?: number;
}

export class CreateWebhookDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  url: string;

  @IsArray()
  @IsString({ each: true })
  events: string[];

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateWebhookDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  url?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  events?: string[];

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  lastDeliveryAt?: string;
}

export class CreateAuditLogDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  actor: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  actorRole: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  action: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  entityType: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  entityRef: string;

  @IsOptional()
  @IsString()
  @IsIn(AUDIT_SEVERITIES)
  severity?: string;

  @IsString()
  @IsNotEmpty()
  summary: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  ipAddress?: string;
}

export class CreateReportDefinitionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  sourceKey: string;

  @IsArray()
  @IsString({ each: true })
  columns: string[];

  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  schedule?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  createdBy?: string;
}

export class UpdateReportDefinitionDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  sourceKey?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  columns?: string[];

  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  schedule?: string;
}
