import {
  IsBooleanString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { PaginationQueryDto } from 'src/common/dto/pagination-query.dto';

export const INVENTORY_REASONS = [
  'restock',
  'usage',
  'audit',
  'damage',
] as const;

export class QueryInventoryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @IsOptional()
  @IsUUID()
  partId?: string;

  @IsOptional()
  @IsBooleanString()
  lowStock?: string;

  @IsOptional()
  @IsUUID()
  organizationId?: string;
}

export class QueryMovementsDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @IsOptional()
  @IsUUID()
  partId?: string;

  @IsOptional()
  @IsUUID()
  organizationId?: string;
}

export class AdjustInventoryDto {
  @IsUUID()
  warehouseId: string;

  @IsUUID()
  partId: string;

  @IsInt()
  delta: number;

  @IsString()
  @IsIn(INVENTORY_REASONS)
  reason: (typeof INVENTORY_REASONS)[number];

  @IsOptional()
  @IsUUID()
  workOrderId?: string;

  @IsOptional()
  @IsUUID()
  organizationId?: string;
}
