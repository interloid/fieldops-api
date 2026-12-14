import { IsOptional } from 'class-validator';

export class UpdatePreferencesDto {
  @IsOptional()
  dashboardLayout?: unknown;

  @IsOptional()
  timelineSlots?: unknown;
}
