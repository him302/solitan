import { Injectable } from '@nestjs/common';
import { RedisService } from '../../realtime/redis.service';
import type { OtpStore, OtpRecord } from './otp-store';

/**
 * Redis-backed OTP storage for production use.
 *
 * TTL is set on Redis keys so codes automatically expire. Shared across instances.
 * Each OTP code occupies ~100 bytes; Redis memory grows linearly with active codes.
 */
@Injectable()
export class RedisOtpStore implements OtpStore {
  private readonly prefix = 'otp:';

  constructor(private readonly redis: RedisService) {}

  async get(phone: string): Promise<OtpRecord | null> {
    const client = this.redis.getClient();
    if (!client) return null;

    const key = `${this.prefix}${phone}`;
    const json = await client.get(key);
    if (!json) return null;

    try {
      return JSON.parse(json) as OtpRecord;
    } catch {
      // Corrupted data; treat as missing
      await client.del(key);
      return null;
    }
  }

  async set(phone: string, record: OtpRecord): Promise<void> {
    const client = this.redis.getClient();
    if (!client) throw new Error('Redis not available');

    const key = `${this.prefix}${phone}`;
    const ttlSeconds = Math.ceil((record.expiresAt - Date.now()) / 1000);

    if (ttlSeconds <= 0) {
      // Already expired; don't store it
      await client.del(key);
      return;
    }

    await client.setex(key, ttlSeconds, JSON.stringify(record));
  }

  async delete(phone: string): Promise<void> {
    const client = this.redis.getClient();
    if (!client) return;

    const key = `${this.prefix}${phone}`;
    await client.del(key);
  }
}
