import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PurchasesService } from './purchases.service';
import { VouchersService } from '../vouchers/vouchers.service';
import { VerifyPurchaseDto } from './dto/verify-purchase.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserResponseDto } from '../auth/dto';
import { Public } from '../auth/decorators/public.decorator';
import { DeviceId } from '../common/device-id.decorator';

@ApiTags('purchases')
@ApiBearerAuth('JWT-auth')
@Controller('purchases')
export class PurchasesController {
  constructor(
    private readonly purchasesService: PurchasesService,
    private readonly vouchersService: VouchersService,
  ) {}

  @Public()
  @Post('verify')
  @ApiOperation({
    summary: 'Verify an in-app purchase',
    description: 'Verifies an App Store or Google Play purchase (new or restored) and unlocks its tours forever. Works with a JWT or, for the mobile apps (no login), with the X-Device-Id header.',
  })
  @ApiResponse({ status: 201, description: 'Purchase verified; returns the unlocked tour ids' })
  @ApiResponse({ status: 400, description: 'Invalid, refunded or pending purchase, or unknown product' })
  @ApiResponse({ status: 503, description: 'Store verification not configured on the server' })
  async verify(
    @Body() dto: VerifyPurchaseDto,
    @CurrentUser() user?: UserResponseDto,
    @DeviceId() deviceId?: string,
  ) {
    const userId = await this.vouchersService.resolveUserId(user?.id, deviceId);
    return this.purchasesService.verifyAndGrant(userId, dto);
  }
}
