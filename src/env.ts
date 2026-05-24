const isProduction = process.env.NODE_ENV === 'production';

function readApiKey(): string {
  return process.env.API_KEY?.trim() ?? '';
}

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) {
    console.error(`${name} deve ser um inteiro positivo (recebido: ${raw})`);
    process.exit(1);
  }
  return Math.floor(n);
}

const apiKey = readApiKey();

if (isProduction && !apiKey) {
  console.error(
    'API_KEY é obrigatória em produção. Defina no servidor (ex.: fly secrets set API_KEY=...).',
  );
  process.exit(1);
}

if (isProduction && apiKey.length < 24) {
  console.error('API_KEY em produção deve ter pelo menos 24 caracteres.');
  process.exit(1);
}

export const env = {
  isProduction,
  port: Number(process.env.PORT ?? 4000),
  apiKey,
  /** Exige X-API-Key em produção ou quando API_KEY está definida no .env local. */
  requireApiKey: isProduction || apiKey.length > 0,
  rateLimit: {
    windowMs: readPositiveInt('RATE_LIMIT_WINDOW_MS', 60_000),
    apiMax: readPositiveInt('RATE_LIMIT_API_MAX', 120),
    appointmentsMax: readPositiveInt('RATE_LIMIT_APPOINTMENTS_MAX', 10),
  },
} as const;
