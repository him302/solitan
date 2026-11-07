import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppConfigService } from '../config/app-config.service';
import { RedisModule } from '../realtime/redis.module';
import { RedisService } from '../realtime/redis.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordService } from './password/password.service';
import { OtpService } from './otp/otp.service';
import { OTP_STORE, InMemoryOtpStore } from './otp/otp-store';
import { RedisOtpStore } from './otp/redis-otp-store';
import { OTP_PROVIDER, DevOtpProvider } from './otp/otp-provider';
import { TokenService } from './tokens/token.service';
import {
  REFRESH_TOKEN_REPOSITORY,
  PrismaRefreshTokenRepository,
} from './tokens/refresh-token.repository';
import { SALON_MEMBERSHIP, PrismaSalonMembershipChecker } from './salon-membership.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from './guards/optional-jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { SalonScopeGuard } from './guards/salon-scope.guard';

/**
 * Authentication + authorization foundation.
 *
 * OTP storage is automatically upgraded to Redis when available (multi-instance,
 * TTL-backed, survives restarts). Falls back to in-memory for development without Redis.
 * OTP provider is the dev stub (SMS provider later). Throttling uses the default
 * in-memory store (foundation for login + OTP abuse protection).
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        secret: config.jwtAccessSecret,
        signOptions: { expiresIn: config.jwtAccessTtl },
      }),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }]),
    RedisModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    OtpService,
    TokenService,
    RedisOtpStore,
    InMemoryOtpStore,
    {
      provide: OTP_STORE,
      useFactory: (redis: RedisService, memory: InMemoryOtpStore, redisStore: RedisOtpStore) => {
        // Use Redis OTP store if Redis is configured, otherwise fall back to in-memory.
        return redis.getClient() ? redisStore : memory;
      },
      inject: [RedisService, InMemoryOtpStore, RedisOtpStore],
    },
    { provide: OTP_PROVIDER, useClass: DevOtpProvider },
    { provide: REFRESH_TOKEN_REPOSITORY, useClass: PrismaRefreshTokenRepository },
    { provide: SALON_MEMBERSHIP, useClass: PrismaSalonMembershipChecker },
    JwtAuthGuard,
    OptionalJwtAuthGuard,
    RolesGuard,
    SalonScopeGuard,
  ],
  exports: [
    JwtAuthGuard,
    OptionalJwtAuthGuard,
    RolesGuard,
    SalonScopeGuard,
    TokenService,
    SALON_MEMBERSHIP,
  ],
})
export class AuthModule {}
