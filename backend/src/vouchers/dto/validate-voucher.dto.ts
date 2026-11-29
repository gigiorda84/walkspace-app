import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ValidateVoucherDto {
  @ApiProperty({
    description: 'Voucher code to validate and redeem',
    example: 'PREMIUM2024',
    minLength: 1,
  })
  @IsNotEmpty()
  @IsString()
  code: string;

  @ApiProperty({
    description: 'Tour the user is unlocking; rejects codes for a different tour',
    required: false,
  })
  @IsOptional()
  @IsString()
  tourId?: string;
}
