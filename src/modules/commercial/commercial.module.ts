import { Module } from '@nestjs/common';
import { CommercialService } from './commercial.service';
import { QuotesController } from './quotes.controller';
import { InvoicesController } from './invoices.controller';
import { PaymentsController } from './payments.controller';

@Module({
  controllers: [QuotesController, InvoicesController, PaymentsController],
  providers: [CommercialService],
})
export class CommercialModule {}
