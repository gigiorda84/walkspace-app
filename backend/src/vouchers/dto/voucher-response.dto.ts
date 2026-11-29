export class VoucherResponseDto {
  success: boolean;
  message: string;
  tourId?: string;
  tourTitle?: string;
  expiresAt?: Date | null; // null = unlocked forever
}
