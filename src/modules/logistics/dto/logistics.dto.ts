import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

const WAREHOUSE_TYPES = ['Main Depot', 'Regional Hub', 'Mobile Van'] as const;
const CYCLE_STATUSES = ['Reconciled', 'Due Soon', 'Discrepancy'] as const;
const TRANSFER_STATUSES = [
  'Requested',
  'In Transit',
  'Received',
  'Cancelled',
] as const;

export class CreateWarehouseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  code: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @IsString()
  @IsIn(WAREHOUSE_TYPES)
  type: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  city: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  region?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  manager: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  capacityUnits?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  occupiedUnits?: number;

  @IsOptional()
  @IsString()
  @IsIn(CYCLE_STATUSES)
  cycleCountStatus?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  lastCountedAt?: string;
}

export class UpdateWarehouseDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @IsIn(WAREHOUSE_TYPES)
  type?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  region?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  manager?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  capacityUnits?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  occupiedUnits?: number;

  @IsOptional()
  @IsString()
  @IsIn(CYCLE_STATUSES)
  cycleCountStatus?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  lastCountedAt?: string;
}

export class CreateStockTransferDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  transferNo?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  partName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  sku: string;

  @IsInt()
  @Min(1)
  quantity: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  fromWarehouse: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  toWarehouse: string;

  @IsOptional()
  @IsString()
  @IsIn(TRANSFER_STATUSES)
  status?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  requestedBy: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  eta?: string;
}

export class UpdateStockTransferDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  partName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  sku?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  fromWarehouse?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  toWarehouse?: string;

  @IsOptional()
  @IsString()
  @IsIn(TRANSFER_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  requestedBy?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  eta?: string;
}
