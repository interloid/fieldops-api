import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from 'src/common/dto/pagination-query.dto';

export const REPORT_FORMATS = ['csv', 'pdf', 'xlsx', 'json'] as const;

export class QueryReportsDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}

export class CreateReportDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  source: string;

  @IsOptional()
  @IsString()
  @IsIn(REPORT_FORMATS)
  format?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  columns?: string[];

  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  schedule?: Record<string, unknown>;

  @IsOptional()
  @IsUUID()
  organizationId?: string;
}

export class UpdateReportDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @IsIn(REPORT_FORMATS)
  format?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  columns?: string[];

  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  schedule?: Record<string, unknown>;
}

export class GenerateReportDto {
  @IsObject()
  config: {
    id?: string;
    name: string;
    source: string;
    format?: string;
    columns?: string[];
    filters?: Record<string, unknown>;
    organizationId?: string;
  };

  @IsOptional()
  @IsInt()
  @Min(0)
  rowCount?: number;
}
