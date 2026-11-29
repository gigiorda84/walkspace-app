import { Module } from '@nestjs/common';
import { AdminVouchersController } from './admin-vouchers.controller';
import { AdminVouchersService } from './admin-vouchers.service';
import { PrismaService } from '../../prisma.service';

@Module({
  controllers: [AdminVouchersController],
  providers: [AdminVouchersService, PrismaService],
})
export class AdminVouchersModule {}
