import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';

import { initDb } from './db.js';
import { env } from './env.js';
import { requireApiKey } from './middleware/api-key.js';
import { rateLimit } from './middleware/rate-limit.js';
import { api } from './routes.js';
import { seedIfEmpty } from './seed-runtime.js';

initDb();
seedIfEmpty();

const app = new Hono();

app.use(
  '*',
  cors({
    origin: '*',
    allowHeaders: ['Content-Type', 'X-Client-Id', 'X-API-Key'],
    allowMethods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  }),
);

app.use(
  '/api/*',
  rateLimit({
    prefix: 'api',
    windowMs: env.rateLimit.windowMs,
    max: env.rateLimit.apiMax,
  }),
);

app.use('/api/*', requireApiKey);

app.get('/health', (c) => c.json({ ok: true, ts: new Date().toISOString() }));

app.route('/api', api);

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status);
  }
  console.error(err);
  return c.json({ error: 'Erro interno' }, 500);
});

app.notFound((c) => c.json({ error: 'Não encontrado' }, 404));

serve({ fetch: app.fetch, port: env.port }, () => {
  const keyStatus = env.requireApiKey ? 'API key ativa' : 'API key desativada (dev)';
  console.log(`barbearia-api em http://0.0.0.0:${env.port} (${keyStatus})`);
});
