import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Environment, SignedDataVerifier, VerificationException } from '@apple/app-store-server-library';
import { GoogleAuth } from 'google-auth-library';
import { PrismaService } from '../prisma.service';
import { APPLE_ROOT_CA_G3 } from './apple-root-ca-g3';
import { VerifyPurchaseDto } from './dto/verify-purchase.dto';

const IOS_BUNDLE_ID = 'com.bandite.SonicWalkscape';
const IOS_APP_APPLE_ID = 6757606425;
const ANDROID_PACKAGE = 'com.bandite.sonicwalkscape';
// Installs one purchase may unlock (new phones, reinstalls): caps a receipt shared with others
const MAX_INSTALLS_PER_PURCHASE = 10;

interface StoreTransaction {
  productId: string;
  transactionId: string;
}

@Injectable()
export class PurchasesService {
  private readonly logger = new Logger(PurchasesService.name);

  // App Review and TestFlight buy in the Sandbox, so both environments are accepted.
  // No online (OCSP) checks: a network problem at Apple must not block a paid unlock.
  private readonly appleVerifiers: Record<string, SignedDataVerifier> = {
    [Environment.PRODUCTION]: new SignedDataVerifier(
      [Buffer.from(APPLE_ROOT_CA_G3)], false, Environment.PRODUCTION, IOS_BUNDLE_ID, IOS_APP_APPLE_ID,
    ),
    [Environment.SANDBOX]: new SignedDataVerifier(
      [Buffer.from(APPLE_ROOT_CA_G3)], false, Environment.SANDBOX, IOS_BUNDLE_ID,
    ),
  };

  private googleAuth?: GoogleAuth;

  constructor(private readonly prisma: PrismaService) {}

  // Verify a store purchase (new or restored) and unlock its tours forever on this install
  async verifyAndGrant(userId: string, dto: VerifyPurchaseDto) {
    const transaction =
      dto.platform === 'ios'
        ? await this.verifyApple(dto.token)
        : await this.verifyGoogle(dto.productId, dto.token);
    if (transaction.productId !== dto.productId) {
      throw new BadRequestException('Invalid purchase');
    }

    const product = await this.prisma.storeProduct.findUnique({
      where: { id: transaction.productId },
      select: { forOwnersOfId: true, tours: { select: { id: true } } },
    });
    if (!product || product.tours.length === 0) {
      throw new BadRequestException('Unknown product');
    }
    const tourIds = product.tours.map((t) => t.id);

    await this.prisma.$transaction(async (tx) => {
      // One request at a time per store transaction, so simultaneous restores can't exceed the cap
      const lockKey = `${dto.platform}:${transaction.transactionId}`;
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${lockKey}))`;
      const installs = await tx.purchase.findMany({
        where: { platform: dto.platform, transactionId: transaction.transactionId },
        select: { userId: true },
      });
      if (!installs.some((p) => p.userId === userId)) {
        // The discounted second tour needs the other tour owned forever. Checked on a new purchase only:
        // restoring an accepted purchase on another install must work in any order.
        if (installs.length === 0 && product.forOwnersOfId) {
          const owned = await tx.userTourAccess.findFirst({
            where: { userId, tourId: product.forOwnersOfId, expiresAt: null },
          });
          if (!owned) {
            this.logger.warn(`Discounted ${transaction.productId} bought without owning the other tour`);
            throw new BadRequestException('Not eligible for this product');
          }
        }
        if (installs.length >= MAX_INSTALLS_PER_PURCHASE) {
          this.logger.warn(`${dto.platform} purchase of ${transaction.productId} reused on too many installs`);
          throw new ConflictException('Purchase already used on too many devices');
        }
        await tx.purchase.create({
          data: {
            platform: dto.platform,
            transactionId: transaction.transactionId,
            productId: transaction.productId,
            userId,
          },
        });
      }
      for (const tourId of tourIds) {
        await tx.userTourAccess.upsert({
          where: { userId_tourId: { userId, tourId } },
          create: { userId, tourId, source: 'purchase', expiresAt: null },
          update: { source: 'purchase', expiresAt: null },
        });
      }
    });

    return { success: true, tourIds };
  }

  // StoreKit 2 signed transaction (JWS), checked against Apple's root certificate
  private async verifyApple(jws: string): Promise<StoreTransaction> {
    let payload: Awaited<ReturnType<SignedDataVerifier['verifyAndDecodeTransaction']>>;
    try {
      // The claimed environment only picks the verifier: each verifier rejects any other environment
      const { environment } = JSON.parse(Buffer.from(jws.split('.')[1] ?? '', 'base64url').toString());
      const verifier = this.appleVerifiers[environment];
      if (!verifier) {
        throw new Error(`Unsupported environment: ${environment}`);
      }
      payload = await verifier.verifyAndDecodeTransaction(jws);
    } catch (error) {
      const reason = error instanceof VerificationException ? `verification status ${error.status}` : String(error);
      this.logger.warn(`Apple transaction rejected: ${reason}`);
      throw new BadRequestException('Invalid purchase');
    }
    if (payload.revocationDate || !payload.productId || !payload.transactionId) {
      this.logger.warn(`Apple purchase of ${payload.productId} refunded or incomplete`);
      throw new BadRequestException('Invalid purchase');
    }
    return { productId: payload.productId, transactionId: payload.transactionId };
  }

  // Google Play one-time product, checked with the Play Developer API and then acknowledged
  // (an unacknowledged purchase is refunded by Google after 3 days)
  private async verifyGoogle(productId: string, token: string): Promise<StoreTransaction> {
    const credentials = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON;
    if (!credentials) {
      throw new ServiceUnavailableException('Google Play purchases are not configured');
    }
    this.googleAuth ??= new GoogleAuth({
      credentials: JSON.parse(credentials),
      scopes: ['https://www.googleapis.com/auth/androidpublisher'],
    });

    const url =
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${ANDROID_PACKAGE}` +
      `/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}`;
    let purchase: { purchaseState?: number; acknowledgementState?: number };
    try {
      purchase = (await this.googleAuth.request<typeof purchase>({ url })).data;
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status ?? 0;
      // Unknown or malformed token/product. Auth, permission and network errors stay 500 (the app retries)
      if ([400, 404, 410].includes(status)) {
        this.logger.warn(`Google purchase rejected (${status}) for ${productId}`);
        throw new BadRequestException('Invalid purchase');
      }
      throw error;
    }

    // 0 = purchased, 1 = canceled, 2 = pending (e.g. cash payment not made yet)
    if (purchase.purchaseState !== 0) {
      throw new BadRequestException('Purchase not completed');
    }
    if (purchase.acknowledgementState === 0) {
      await this.googleAuth.request({ url: `${url}:acknowledge`, method: 'POST' });
    }
    return { productId, transactionId: token };
  }
}
