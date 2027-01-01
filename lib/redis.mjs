import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

export const ipLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, '60 s'),
  analytics: true,
  prefix: '@ratelimit/portfolio/ip',
});

export const dailyGlobalLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.fixedWindow(200, '24 h'),
  analytics: true,
  prefix: '@ratelimit/portfolio/daily',
});

export default redis;
