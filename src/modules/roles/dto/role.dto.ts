import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class RolePermissionItemDto {
  @IsString()
  @IsNotEmpty()
  module: string;

  @IsBoolean()
  view: boolean;

  @IsBoolean()
  create: boolean;

  @IsBoolean()
  edit: boolean;

  @IsBoolean()
  delete: boolean;

  @IsBoolean()
  approve: boolean;
}

export class CreateRoleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isVisibleToAll?: boolean;

  @IsOptional()
  @IsBoolean()
  showForCustomer?: boolean;

  @IsOptional()
  @IsBoolean()
  showForOperator?: boolean;

  @IsOptional()
  @IsBoolean()
  platformAdminOnly?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RolePermissionItemDto)
  permissions?: RolePermissionItemDto[];
}

export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isVisibleToAll?: boolean;

  @IsOptional()
  @IsBoolean()
  showForCustomer?: boolean;

  @IsOptional()
  @IsBoolean()
  showForOperator?: boolean;

  @IsOptional()
  @IsBoolean()
  platformAdminOnly?: boolean;
}

export class UpdateRolePermissionsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RolePermissionItemDto)
  permissions: RolePermissionItemDto[];
}
