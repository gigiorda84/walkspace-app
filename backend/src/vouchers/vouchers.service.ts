import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { ACCESS_DURATION_HOURS, activeAccess } from '../common/access';
import {
  ValidateVoucherDto,
  VoucherResponseDto,
  UserToursResponseDto,
  UserTourAccessDto,
} from './dto';

@Injectable()
export class VouchersService {
  constructor(private readonly prisma: PrismaService) {}

  // The mobile apps have no login: find or create the anonymous User for this install
  async resolveUserId(userId?: string, deviceId?: string): Promise<string> {
    if (userId) return userId;
    if (!deviceId) {
      throw new BadRequestException('Missing device id');
    }
    const user = await this.prisma.user.upsert({
      where: { deviceId },
      create: { deviceId },
      update: {},
      select: { id: true },
    });
    return user.id;
  }

  async validateAndRedeemVoucher(
    userId: string,
    dto: ValidateVoucherDto,
  ): Promise<VoucherResponseDto> {
    // Normalize code to uppercase for case-insensitive lookup
    const code = dto.code.trim().toUpperCase();

    // Find voucher
    const voucher = await this.prisma.voucher.findUnique({
      where: { code },
      include: {
        batch: { select: { permanentAccess: true, tours: { select: { id: true } } } },
      },
    });

    if (!voucher || !voucher.isActive) {
      throw new NotFoundException('Invalid voucher code');
    }

    // Check expiration
    if (voucher.expiresAt && voucher.expiresAt < new Date()) {
      throw new BadRequestException('This voucher has expired');
    }

    // Check usage limits
    if (voucher.usesSoFar >= voucher.maxUses) {
      throw new BadRequestException('This voucher has reached its maximum usage limit');
    }

    // Tours of the code: those of its batch (codes without a batch keep their single tour)
    const tourIds = voucher.batch
      ? voucher.batch.tours.map((t) => t.id)
      : voucher.tourId ? [voucher.tourId] : [];
    if (tourIds.length === 0) {
      throw new BadRequestException('This voucher is not associated with a tour');
    }
    if (dto.tourId && !tourIds.includes(dto.tourId)) {
      throw new BadRequestException('This voucher is for a different tour');
    }
    const tourId = dto.tourId || tourIds[0];

    // Sold codes unlock the tours forever, gift codes for 48 hours
    const permanent = voucher.batch?.permanentAccess ?? false;

    // Tours the user can still gain: no active access, or a running 48h grant that a sold code replaces
    const existingAccess = await this.prisma.userTourAccess.findMany({
      where: { userId, tourId: { in: tourIds }, ...activeAccess() },
    });
    const toGrant = tourIds.filter((id) => {
      const access = existingAccess.find((a) => a.tourId === id);
      return !access || (permanent && access.expiresAt !== null);
    });
    if (toGrant.length === 0) {
      throw new ConflictException('You already have access to this tour');
    }

    const expiresAt = permanent
      ? null
      : new Date(Date.now() + ACCESS_DURATION_HOURS * 60 * 60 * 1000);

    // Atomic transaction: claim a use + grant access + record redemption
    await this.prisma.$transaction(async (tx) => {
      // Conditional increment so simultaneous redemptions can't exceed maxUses
      const claimed = await tx.voucher.updateMany({
        where: { id: voucher.id, isActive: true, usesSoFar: { lt: voucher.maxUses } },
        data: { usesSoFar: { increment: 1 } },
      });
      if (claimed.count === 0) {
        throw new BadRequestException('This voucher has reached its maximum usage limit');
      }

      // One use unlocks every tour of the code (renews expired grants)
      for (const id of toGrant) {
        await tx.userTourAccess.upsert({
          where: { userId_tourId: { userId, tourId: id } },
          create: { userId, tourId: id, source: 'voucher', expiresAt },
          update: { source: 'voucher', expiresAt },
        });
        await tx.voucherRedemption.create({
          data: { voucherId: voucher.id, userId, tourId: id },
        });
      }
    });

    // Title of the tour the code was entered for
    const version = await this.prisma.tourVersion.findFirst({
      where: { tourId, status: 'published' },
      select: { title: true },
    });
    const tourTitle = version?.title || 'Unknown Tour';

    return {
      success: true,
      message: 'Voucher redeemed successfully',
      tourId,
      tourTitle,
      expiresAt,
    };
  }

  async getUserTours(userId: string): Promise<UserToursResponseDto> {
    const userAccess = await this.prisma.userTourAccess.findMany({
      where: { userId },
      include: {
        tour: {
          include: {
            versions: {
              where: { status: 'published' },
              take: 1,
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const tours: UserTourAccessDto[] = userAccess
      .filter((access) => access.tour.versions.length > 0)
      .map((access) => ({
        tourId: access.tourId,
        tourTitle: access.tour.versions[0].title,
        tourSlug: access.tour.slug,
        grantedAt: access.createdAt,
      }));

    return { tours };
  }
}
