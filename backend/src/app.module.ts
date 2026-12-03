import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TerminusModule } from '@nestjs/terminus';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma.service';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { CmsAuthModule } from './cms-auth/cms-auth.module';
import { UsersModule } from './users/users.module';
import { ToursModule } from './tours/tours.module';
import { MediaModule } from './media/media.module';
import { VouchersModule } from './vouchers/vouchers.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AdminToursModule } from './admin/tours/admin-tours.module';
import { AdminMediaModule } from './admin/media/admin-media.module';
import { AdminAnalyticsModule } from './admin/analytics/admin-analytics.module';
import { AdminVouchersModule } from './admin/vouchers/admin-vouchers.module';
import { SetupModule } from './setup/setup.module';
import { FeedbackModule } from './feedback/feedback.module';
import { PurchasesModule } from './purchases/purchases.module';
import { AppVersionMiddleware } from './common/app-version.middleware';
import { ToursController } from './tours/tours.controller';
import { VouchersController } from './vouchers/vouchers.controller';
import { PurchasesController } from './purchases/purchases.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TerminusModule,
    AuthModule,
    CmsAuthModule,
    UsersModule,
    ToursModule,
    MediaModule,
    VouchersModule,
    AnalyticsModule,
    AdminToursModule,
    AdminMediaModule,
    AdminAnalyticsModule,
    AdminVouchersModule,
    SetupModule,
    FeedbackModule,
    PurchasesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    PrismaService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
  exports: [PrismaService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Only the routes the mobile apps need to play a tour
    consumer.apply(AppVersionMiddleware).forRoutes(ToursController, VouchersController, PurchasesController);
  }
}
