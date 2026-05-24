import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function pruneExpired(now: number): void {
  if (buckets.size < 500) return;
  for (const [key, bucket] of buckets) {
    if (now >= bucket.resetAt) buckets.delete(key);
  }
}

export function clientIp(c: Context): string {
  const forwarded = c.req.header('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = c.req.header('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function rateLimit(options: { windowMs: number; max: number; prefix: string }) {
  return async (c: Context, next: Next) => {
    const now = Date.now();
    const key = `${options.prefix}:${clientIp(c)}`;
    let bucket = buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    pruneExpired(now);

    if (bucket.count > options.max) {
      const retrySec = Math.ceil((bucket.resetAt - now) / 1000);
      throw new HTTPException(429, {
        message: `Muitas requisições. Tente novamente em ${retrySec}s.`,
      });
    }

    await next();
  };
}
