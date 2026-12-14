import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from 'src/common/dto/pagination-query.dto';

export class QueryOrganizationsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter organizations by verification status',
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({
    description: 'Filter organizations by type (platform, operator, customer)',
  })
  @IsOptional()
  @IsString()
  @IsIn(['platform', 'operator', 'customer'])
  type?: string;
}
