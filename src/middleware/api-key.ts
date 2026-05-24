import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';

import { env } from '../env.js';

export async function requireApiKey(c: Context, next: Next) {
  if (!env.requireApiKey) {
    await next();
    return;
  }

  const key = c.req.header('X-API-Key');
  if (!key || key !== env.apiKey) {
    throw new HTTPException(401, { message: 'API key inválida' });
  }

  await next();
}
