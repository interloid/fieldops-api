import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

const QUOTE_STATUSES = [
  'Draft',
  'Sent',
  'Approved',
  'Declined',
  'Converted',
] as const;

const INVOICE_STATUSES = [
  'Draft',
  'Issued',
  'Partially Paid',
  'Paid',
  'Overdue',
] as const;

const PAYMENT_STATUSES = ['Completed', 'Pending', 'Refunded'] as const;

export class CreateQuoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  quoteNo?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  customer: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @IsIn(QUOTE_STATUSES)
  status?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  validUntil: string;

  @IsArray()
  lineItems: unknown[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  taxRate?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateQuoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  customer?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @IsIn(QUOTE_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  validUntil?: string;

  @IsOptional()
  @IsArray()
  lineItems?: unknown[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  taxRate?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateInvoiceDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  invoiceNo?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  customer: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  workOrderRef?: string;

  @IsOptional()
  @IsUUID()
  quoteId?: string;

  @IsOptional()
  @IsString()
  @IsIn(INVOICE_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  issuedAt?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  dueDate: string;

  @IsArray()
  lineItems: unknown[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  taxRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  amountPaid?: number;
}

export class UpdateInvoiceDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  customer?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  workOrderRef?: string;

  @IsOptional()
  @IsString()
  @IsIn(INVOICE_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  issuedAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  dueDate?: string;

  @IsOptional()
  @IsArray()
  lineItems?: unknown[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  taxRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  amountPaid?: number;
}

export class CreatePaymentDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  paymentNo?: string;

  @IsOptional()
  @IsUUID()
  invoiceId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  invoiceNo: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  customer: string;

  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  method: string;

  @IsOptional()
  @IsString()
  @IsIn(PAYMENT_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  paidAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string;
}
