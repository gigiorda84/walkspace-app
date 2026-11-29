import { IsString, IsInt, IsOptional, IsDateString, IsBoolean, Min, Max, Matches, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class CreateVoucherBatchDto {
  @ApiProperty({ description: 'Batch name', example: 'Scuola Manzoni 3B' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Notes (buyer, invoice, ...)', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Tour unlocked by the codes' })
  @IsString()
  tourId: string;

  @ApiProperty({ description: 'Number of codes to generate', example: 30, minimum: 1, maximum: 1000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  quantity: number;

  @ApiProperty({ description: 'Uses per code (1 = individual, N = group code)', example: 1, minimum: 1, maximum: 1000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  maxUsesPerCode: number;

  @ApiProperty({ description: 'Last day codes can be redeemed (YYYY-MM-DD or ISO date)', example: '2026-12-31' })
  @IsDateString()
  expiresAt: string;

  @ApiProperty({ description: 'true = sold codes, tour unlocked forever; false = gift codes, 48 hours', required: false, default: false })
  @IsOptional()
  @IsBoolean()
  permanentAccess?: boolean;

  @ApiProperty({ description: 'Optional code prefix', required: false, example: 'SCUOLA' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  @Matches(/^[A-Z0-9-]*$/)
  codePrefix?: string;
}
