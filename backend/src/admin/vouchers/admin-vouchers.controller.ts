import { Controller, Get, Post, Patch, Delete, Body, Param, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { AdminVouchersService } from './admin-vouchers.service';
import { CreateVoucherBatchDto } from './dto/create-voucher-batch.dto';
import { CmsJwtAuthGuard } from '../../cms-auth/guards/cms-jwt-auth.guard';
import { Public } from '../../auth/decorators/public.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';

class SetVoucherActiveDto {
  @IsBoolean()
  isActive: boolean;
}

@ApiTags('admin-vouchers')
@Controller('admin')
@Public()
@UseGuards(CmsJwtAuthGuard)
export class AdminVouchersController {
  constructor(private readonly adminVouchersService: AdminVouchersService) {}

  @Get('voucher-batches')
  @ApiOperation({ summary: '[CMS] List voucher batches' })
  listBatches() {
    return this.adminVouchersService.listBatches();
  }

  @Post('voucher-batches')
  @ApiOperation({ summary: '[CMS] Generate a batch of voucher codes' })
  createBatch(@Body() dto: CreateVoucherBatchDto, @CurrentUser() cmsUser: { id: string }) {
    return this.adminVouchersService.createBatch(dto, cmsUser.id);
  }

  @Get('voucher-batches/:id')
  @ApiOperation({ summary: '[CMS] Get a voucher batch' })
  getBatch(@Param('id') id: string) {
    return this.adminVouchersService.getBatch(id);
  }

  @Delete('voucher-batches/:id')
  @ApiOperation({ summary: '[CMS] Delete a batch with no redeemed codes' })
  deleteBatch(@Param('id') id: string) {
    return this.adminVouchersService.deleteBatch(id);
  }

  @Get('voucher-batches/:id/vouchers')
  @ApiOperation({ summary: '[CMS] List the codes of a batch' })
  listVouchers(@Param('id') id: string) {
    return this.adminVouchersService.listVouchers(id);
  }

  @Get('voucher-batches/:id/export')
  @ApiOperation({ summary: '[CMS] Export the codes of a batch as CSV' })
  async exportBatch(@Param('id') id: string, @Res() res: Response) {
    const { filename, body } = await this.adminVouchersService.exportBatchCsv(id);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(body);
  }

  @Patch('vouchers/:id')
  @ApiOperation({ summary: '[CMS] Activate or deactivate a code' })
  setVoucherActive(@Param('id') id: string, @Body() dto: SetVoucherActiveDto) {
    return this.adminVouchersService.setVoucherActive(id, dto.isActive);
  }
}
