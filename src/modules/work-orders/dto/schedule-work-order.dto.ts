import {
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class ScheduleWorkOrderDto {
  @IsOptional()
  @IsUUID()
  technicianId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  scheduledDate?: string;

  @IsOptional()
  @IsNumber()
  estimatedHours?: number;
}
