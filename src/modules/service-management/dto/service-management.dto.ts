import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

const CHANNELS = ['Customer Portal', 'Email', 'Phone', 'IoT Alert'] as const;
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
const SR_STATUSES = [
  'New',
  'Triaging',
  'Approved',
  'Converted',
  'Declined',
] as const;
const PM_FREQUENCIES = [
  'Monthly',
  'Quarterly',
  'Semi-Annual',
  'Annual',
] as const;
const PM_STATUSES = ['Scheduled', 'Due Soon', 'Overdue', 'Paused'] as const;
const CONTRACT_TIERS = [
  'Platinum 24/7',
  'Gold Business',
  'Silver Standard',
] as const;
const CONTRACT_STATUSES = [
  'Active',
  'Expiring Soon',
  'Expired',
  'Draft',
] as const;

export class CreateServiceRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  requestNo?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  customer: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  subject: string;

  @IsString()
  @IsIn(CHANNELS)
  channel: string;

  @IsString()
  @IsIn(PRIORITIES)
  priority: string;

  @IsOptional()
  @IsString()
  @IsIn(SR_STATUSES)
  status?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  location: string;

  @IsString()
  @IsNotEmpty()
  description: string;
}

export class UpdateServiceRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  customer?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  subject?: string;

  @IsOptional()
  @IsString()
  @IsIn(CHANNELS)
  channel?: string;

  @IsOptional()
  @IsString()
  @IsIn(PRIORITIES)
  priority?: string;

  @IsOptional()
  @IsString()
  @IsIn(SR_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  location?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class CreateMaintenancePlanDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  planNo?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  assetName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  customer: string;

  @IsString()
  @IsIn(PM_FREQUENCIES)
  frequency: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  nextDueDate: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  assignedTech: string;

  @IsOptional()
  @IsString()
  @IsIn(PM_STATUSES)
  status?: string;

  @IsOptional()
  @IsArray()
  checklist?: unknown[];
}

export class UpdateMaintenancePlanDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  assetName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  customer?: string;

  @IsOptional()
  @IsString()
  @IsIn(PM_FREQUENCIES)
  frequency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  nextDueDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  assignedTech?: string;

  @IsOptional()
  @IsString()
  @IsIn(PM_STATUSES)
  status?: string;

  @IsOptional()
  @IsArray()
  checklist?: unknown[];
}

export class CreateServiceContractDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  contractNo?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  customer: string;

  @IsString()
  @IsIn(CONTRACT_TIERS)
  tier: string;

  @IsOptional()
  @IsString()
  @IsIn(CONTRACT_STATUSES)
  status?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  startDate: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  endDate: string;

  @IsNumber()
  @Min(0)
  annualValue: number;

  @IsInt()
  @Min(1)
  responseSlaHours: number;

  @IsInt()
  @Min(0)
  assetsCovered: number;

  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;
}

export class UpdateServiceContractDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  customer?: string;

  @IsOptional()
  @IsString()
  @IsIn(CONTRACT_TIERS)
  tier?: string;

  @IsOptional()
  @IsString()
  @IsIn(CONTRACT_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  startDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  endDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  annualValue?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  responseSlaHours?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  assetsCovered?: number;

  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;
}
