import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import type { AuthUser } from 'src/modules/auth/interfaces/auth-user.interface';
import { ReportsService } from './reports.service';
import {
  CreateReportDto,
  GenerateReportDto,
  QueryReportsDto,
  UpdateReportDto,
} from './dto/report.dto';

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: QueryReportsDto) {
    return this.reportsService.findAll(user.userId, query);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReportDto) {
    return this.reportsService.create(user.userId, dto);
  }

  @Post('generate')
  generate(@CurrentUser() user: AuthUser, @Body() dto: GenerateReportDto) {
    return this.reportsService.generate(user.userId, dto);
  }

  @Get('history')
  getHistory(@CurrentUser() user: AuthUser, @Query() query: QueryReportsDto) {
    return this.reportsService.getHistory(user.userId, query);
  }

  @Get('history/:runId/download')
  download(
    @CurrentUser() user: AuthUser,
    @Param('runId', ParseUUIDPipe) runId: string,
  ) {
    return this.reportsService.getDownloadUrl(user.userId, runId);
  }

  @Delete('history')
  clearHistory(@CurrentUser() user: AuthUser) {
    return this.reportsService.clearHistory(user.userId);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReportDto,
  ) {
    return this.reportsService.update(user.userId, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.reportsService.remove(user.userId, id);
  }
}
