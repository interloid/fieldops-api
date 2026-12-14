import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/core/database/prisma.service';
import { CacheService } from 'src/core/cache/services/cache.service';
import {
  CACHE_PREFIX,
  CACHE_TTL,
} from 'src/core/cache/constants/cache-keys.constants';
import {
  CreateInvoiceDto,
  CreatePaymentDto,
  CreateQuoteDto,
  UpdateInvoiceDto,
  UpdateQuoteDto,
} from './dto/commercial.dto';

type RawLineItem = { qty?: number; unitPrice?: number };

function computeInvoiceTotal(lineItems: unknown, taxRate: number): number {
  const items = Array.isArray(lineItems) ? (lineItems as RawLineItem[]) : [];
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.qty ?? 0) * Number(item.unitPrice ?? 0),
    0,
  );
  return subtotal + subtotal * (taxRate / 100);
}

@Injectable()
export class CommercialService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
  ) {}

  private async resolveScope(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        organizationId: true,
        organization: { select: { type: true } },
      },
    });
    if (!user) throw new NotFoundException('User organization not found');
    const isPlatform = user.organization?.type === 'platform';
    return {
      organizationId: user.organizationId,
      where: isPlatform ? {} : { organizationId: user.organizationId },
      scopeKey: isPlatform ? 'platform' : `org:${user.organizationId}`,
    };
  }

  private async invalidate() {
    await this.cacheService.delByPrefix(CACHE_PREFIX.COMMERCIAL);
  }

  // ---- Quotes -------------------------------------------------------------

  async listQuotes(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.COMMERCIAL}quotes:${scopeKey}`,
      () =>
        this.prisma.quote.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createQuote(userId: string, dto: CreateQuoteDto) {
    const { organizationId } = await this.resolveScope(userId);
    const created = await this.prisma.quote.create({
      data: {
        organizationId,
        quoteNo: dto.quoteNo ?? `QT-${Date.now().toString().slice(-6)}`,
        customer: dto.customer,
        title: dto.title,
        status: dto.status ?? 'Draft',
        validUntil: dto.validUntil,
        lineItems: dto.lineItems as Prisma.InputJsonValue,
        taxRate: dto.taxRate ?? 8.5,
        notes: dto.notes ?? null,
      },
    });
    await this.invalidate();
    return created;
  }

  async updateQuote(userId: string, id: string, dto: UpdateQuoteDto) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.quote.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Quote not found');

    const { lineItems, ...rest } = dto;
    const updated = await this.prisma.quote.update({
      where: { id },
      data: {
        ...rest,
        ...(lineItems !== undefined
          ? { lineItems: lineItems as Prisma.InputJsonValue }
          : {}),
      },
    });
    await this.invalidate();
    return updated;
  }

  async convertQuoteToInvoice(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const quote = await this.prisma.quote.findFirst({
      where: { id, ...where },
    });
    if (!quote) throw new NotFoundException('Quote not found');
    if (quote.status === 'Converted') {
      throw new BadRequestException('Quote is already converted to an invoice');
    }

    const today = new Date();
    const due = new Date(today);
    due.setDate(due.getDate() + 30);

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedQuote = await tx.quote.update({
        where: { id: quote.id },
        data: { status: 'Converted' },
      });

      const invoice = await tx.invoice.create({
        data: {
          organizationId: quote.organizationId,
          invoiceNo: `INV-${Date.now().toString().slice(-6)}`,
          customer: quote.customer,
          quoteId: quote.id,
          status: 'Issued',
          issuedAt: today.toISOString().slice(0, 10),
          dueDate: due.toISOString().slice(0, 10),
          lineItems: quote.lineItems as Prisma.InputJsonValue,
          taxRate: quote.taxRate,
          amountPaid: 0,
        },
      });

      return { quote: updatedQuote, invoice };
    });

    await this.invalidate();
    return result;
  }

  async deleteQuote(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.quote.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Quote not found');

    await this.prisma.quote.delete({ where: { id } });
    await this.invalidate();
  }

  // ---- Invoices -----------------------------------------------------------

  async listInvoices(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.COMMERCIAL}invoices:${scopeKey}`,
      () =>
        this.prisma.invoice.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createInvoice(userId: string, dto: CreateInvoiceDto) {
    const { organizationId } = await this.resolveScope(userId);
    const created = await this.prisma.invoice.create({
      data: {
        organizationId,
        invoiceNo: dto.invoiceNo ?? `INV-${Date.now().toString().slice(-6)}`,
        customer: dto.customer,
        workOrderRef: dto.workOrderRef ?? null,
        quoteId: dto.quoteId ?? null,
        status: dto.status ?? 'Issued',
        issuedAt: dto.issuedAt ?? new Date().toISOString().slice(0, 10),
        dueDate: dto.dueDate,
        lineItems: dto.lineItems as Prisma.InputJsonValue,
        taxRate: dto.taxRate ?? 8.5,
        amountPaid: dto.amountPaid ?? 0,
      },
    });
    await this.invalidate();
    return created;
  }

  async updateInvoice(userId: string, id: string, dto: UpdateInvoiceDto) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.invoice.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Invoice not found');

    const { lineItems, ...rest } = dto;
    const updated = await this.prisma.invoice.update({
      where: { id },
      data: {
        ...rest,
        ...(lineItems !== undefined
          ? { lineItems: lineItems as Prisma.InputJsonValue }
          : {}),
      },
    });
    await this.invalidate();
    return updated;
  }

  async deleteInvoice(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.invoice.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Invoice not found');

    await this.prisma.invoice.delete({ where: { id } });
    await this.invalidate();
  }

  // ---- Payments -----------------------------------------------------------

  async listPayments(userId: string) {
    const { where, scopeKey } = await this.resolveScope(userId);
    return this.cacheService.getOrSet(
      `${CACHE_PREFIX.COMMERCIAL}payments:${scopeKey}`,
      () =>
        this.prisma.payment.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
      CACHE_TTL.LIST_DEFAULT,
    );
  }

  async createPayment(userId: string, dto: CreatePaymentDto) {
    const { organizationId } = await this.resolveScope(userId);

    const payment = await this.prisma.$transaction(async (tx) => {
      const targetInvoice = dto.invoiceId
        ? await tx.invoice.findFirst({
            where: { id: dto.invoiceId, organizationId },
          })
        : await tx.invoice.findFirst({
            where: { invoiceNo: dto.invoiceNo, organizationId },
          });

      const created = await tx.payment.create({
        data: {
          organizationId,
          paymentNo: dto.paymentNo ?? `PAY-${Date.now().toString().slice(-6)}`,
          invoiceId: targetInvoice?.id ?? dto.invoiceId ?? null,
          invoiceNo: dto.invoiceNo,
          customer: dto.customer,
          amount: dto.amount,
          method: dto.method,
          status: dto.status ?? 'Completed',
          paidAt: dto.paidAt ?? new Date().toISOString().slice(0, 10),
          reference: dto.reference ?? `TXN-${Date.now().toString().slice(-8)}`,
        },
      });

      if (targetInvoice && (dto.status ?? 'Completed') === 'Completed') {
        const nextPaid = targetInvoice.amountPaid + dto.amount;
        const total = computeInvoiceTotal(
          targetInvoice.lineItems,
          targetInvoice.taxRate,
        );
        const nextStatus = nextPaid >= total ? 'Paid' : 'Partially Paid';
        await tx.invoice.update({
          where: { id: targetInvoice.id },
          data: { amountPaid: nextPaid, status: nextStatus },
        });
      }

      return created;
    });

    await this.invalidate();
    return payment;
  }

  async refundPayment(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const payment = await this.prisma.payment.findFirst({
      where: { id, ...where },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status === 'Refunded') {
      throw new BadRequestException('Payment is already refunded');
    }

    const refunded = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'Refunded' },
      });

      if (payment.invoiceId) {
        const inv = await tx.invoice.findUnique({
          where: { id: payment.invoiceId },
        });
        if (inv) {
          const nextPaid = Math.max(0, inv.amountPaid - payment.amount);
          const total = computeInvoiceTotal(inv.lineItems, inv.taxRate);
          const nextStatus =
            nextPaid === 0
              ? 'Issued'
              : nextPaid >= total
                ? 'Paid'
                : 'Partially Paid';
          await tx.invoice.update({
            where: { id: inv.id },
            data: { amountPaid: nextPaid, status: nextStatus },
          });
        }
      }

      return updated;
    });

    await this.invalidate();
    return refunded;
  }

  async deletePayment(userId: string, id: string) {
    const { where } = await this.resolveScope(userId);
    const existing = await this.prisma.payment.findFirst({
      where: { id, ...where },
    });
    if (!existing) throw new NotFoundException('Payment not found');

    await this.prisma.payment.delete({ where: { id } });
    await this.invalidate();
  }
}
