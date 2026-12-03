import { IsIn, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyPurchaseDto {
  @ApiProperty({ enum: ['ios', 'android'] })
  @IsIn(['ios', 'android'])
  platform: 'ios' | 'android';

  @ApiProperty({ description: 'Store product id', example: 'tour_unseen' })
  @IsString()
  @IsNotEmpty()
  productId: string;

  @ApiProperty({ description: 'iOS: StoreKit 2 signed transaction (JWS). Android: purchase token.' })
  @IsString()
  @IsNotEmpty()
  token: string;
}
