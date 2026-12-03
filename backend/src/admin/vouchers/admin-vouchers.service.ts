import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { randomInt } from 'crypto';
import { PrismaService } from '../../prisma.service';
import { CreateVoucherBatchDto } from './dto/create-voucher-batch.dto';

// No 0/O/1/I so codes can be read aloud and typed without mistakes
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;
const BATCH_INCLUDE = {
  _count: { select: { vouchers: true } },
  tours: { select: { id: true, slug: true } },
} as const;

// "YYYY-MM-DD" → last millisecond of that day in Italy (UTC+1 or UTC+2 depending on DST)
function endOfDayInRome(date: string): Date {
  const offset = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Rome', timeZoneName: 'longOffset' })
    .formatToParts(new Date(`${date}T12:00:00Z`))
    .find((part) => part.type === 'timeZoneName')!
    .value.replace('GMT', '');
  return new Date(`${date}T23:59:59.999${offset || 'Z'}`);
}

@Injectable()
export class AdminVouchersService {
  constructor(private readonly prisma: PrismaService) {}

  async listBatches() {
    const batches = await this.prisma.voucherBatch.findMany({
      include: BATCH_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return batches.map(({ _count, ...batch }) => ({ ...batch, voucherCount: _count.vouchers }));
  }

  async getBatch(id: string) {
    const batch = await this.prisma.voucherBatch.findUnique({
      where: { id },
      include: BATCH_INCLUDE,
    });
    if (!batch) {
      throw new NotFoundException('Voucher batch not found');
    }
    const { _count, ...rest } = batch;
    return { ...rest, voucherCount: _count.vouchers };
  }

  async createBatch(dto: CreateVoucherBatchDto, createdByUserId: string) {
    const tourIds = [...new Set(dto.tourIds)];
    const found = await this.prisma.tour.count({ where: { id: { in: tourIds } } });
    if (found !== tourIds.length) {
      throw new NotFoundException('Tour not found');
    }

    // A plain date (the CMS date picker) means "valid through that whole day"
    const expiresAt = /^\d{4}-\d{2}-\d{2}$/.test(dto.expiresAt)
      ? endOfDayInRome(dto.expiresAt)
      : new Date(dto.expiresAt);

    const prefix = dto.codePrefix?.replace(/-+$/, '');
    const codes = new Set<string>();
    while (codes.size < dto.quantity) {
      let random = '';
      for (let i = 0; i < CODE_LENGTH; i++) {
        random += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      }
      codes.add(prefix ? `${prefix}-${random}` : random);
    }

    const batch = await this.prisma.$transaction(async (tx) => {
      const created = await tx.voucherBatch.create({
        data: {
          name: dto.name,
          description: dto.description,
          tours: { connect: tourIds.map((id) => ({ id })) },
          createdByUserId,
          permanentAccess: dto.permanentAccess ?? false,
        },
        include: { tours: { select: { id: true, slug: true } } },
      });
      await tx.voucher.createMany({
        data: [...codes].map((code) => ({
          code,
          batchId: created.id,
          maxUses: dto.maxUsesPerCode,
          expiresAt,
        })),
      });
      return created;
    });

    return { ...batch, voucherCount: codes.size };
  }

  async deleteBatch(id: string) {
    await this.getBatch(id);
    const used = await this.prisma.voucher.count({ where: { batchId: id, usesSoFar: { gt: 0 } } });
    if (used > 0) {
      throw new ConflictException('Some codes have already been redeemed: deactivate them instead');
    }
    await this.prisma.$transaction([
      this.prisma.voucher.deleteMany({ where: { batchId: id } }),
      this.prisma.voucherBatch.delete({ where: { id } }),
    ]);
  }

  async listVouchers(batchId: string) {
    await this.getBatch(batchId);
    return this.prisma.voucher.findMany({
      where: { batchId },
      orderBy: { code: 'asc' },
    });
  }

  async setVoucherActive(id: string, isActive: boolean) {
    const voucher = await this.prisma.voucher.findUnique({ where: { id } });
    if (!voucher) {
      throw new NotFoundException('Voucher not found');
    }
    return this.prisma.voucher.update({ where: { id }, data: { isActive } });
  }

  async exportBatchCsv(batchId: string) {
    const batch = await this.getBatch(batchId);
    const vouchers = await this.listVouchers(batchId);
    const rows = vouchers.map((v) =>
      [v.code, v.maxUses, v.usesSoFar, v.expiresAt?.toISOString() ?? '', v.isActive].join(','),
    );
    return {
      filename: `vouchers-${batch.name.replace(/[^A-Za-z0-9-]+/g, '_')}.csv`,
      body: ['code,max_uses,uses_so_far,expires_at,is_active', ...rows].join('\n'),
    };
  }
}
