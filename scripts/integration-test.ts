/**
 * Teste ponta a ponta da API (mesmos headers que o app mobile).
 * Uso: npm run test:integration
 * Requer API rodando (npm run dev).
 */

const BASE = process.env.API_BASE_URL ?? 'http://127.0.0.1:4000';
const API_KEY = process.env.API_KEY?.trim() ?? '';
const CLIENT_ID = `test-client-${Date.now()}`;

function headers(json = true): HeadersInit {
  const h: Record<string, string> = {
    'X-Client-Id': CLIENT_ID,
  };
  if (json) h['Content-Type'] = 'application/json';
  if (API_KEY) h['X-API-Key'] = API_KEY;
  return h;
}

async function req<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; data: T }> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: headers(body !== undefined),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as T;
  if (!res.ok) {
    const err = data as { error?: string };
    throw new Error(`${method} ${path} → ${res.status}: ${err.error ?? res.statusText}`);
  }
  return { status: res.status, data };
}

function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function main() {
  console.log(`Base: ${BASE} | Client: ${CLIENT_ID}\n`);

  const health = await req<{ ok: boolean }>('GET', '/health');
  console.log('✓ GET /health', health.data);

  const shop = await req<{ name: string }>('GET', '/api/shop');
  console.log('✓ GET /api/shop', shop.data.name);

  const services = await req<unknown[]>('GET', '/api/services');
  console.log(`✓ GET /api/services (${services.data.length})`);

  const professionals = await req<unknown[]>('GET', '/api/professionals');
  console.log(`✓ GET /api/professionals (${professionals.data.length})`);

  const slots = await req<string[]>('GET', '/api/time-slots');
  console.log(`✓ GET /api/time-slots (${slots.data.length})`);

  const date = tomorrow();
  const professionalId = 'joao';
  const avail = await req<{ available: string[] }>(
    'GET',
    `/api/availability?professionalId=${professionalId}&date=${date}`,
  );
  const time = avail.data.available[0];
  if (!time) throw new Error('Nenhum horário disponível amanhã para joao');
  console.log(`✓ GET /api/availability → ${time}`);

  const created = await req<{ id: string; status: string }>('POST', '/api/appointments', {
    serviceId: 'corte-masculino',
    professionalId,
    date,
    time,
  });
  console.log('✓ POST /api/appointments', created.data.id);

  const list = await req<unknown[]>('GET', '/api/appointments');
  console.log(`✓ GET /api/appointments (${list.data.length})`);

  try {
    await req('POST', '/api/appointments', {
      serviceId: 'corte-masculino',
      professionalId,
      date,
      time,
    });
    throw new Error('Esperava 409 no slot duplicado');
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    if (!msg.includes('409')) throw e;
    console.log('✓ POST duplicado → 409 (esperado)');
  }

  const cancelled = await req<{ status: string }>(
    'PATCH',
    `/api/appointments/${created.data.id}/cancel`,
  );
  console.log('✓ PATCH cancel', cancelled.data.status);

  console.log('\n✅ Integração OK — app pode usar a mesma URL no .env');
}

main().catch((e) => {
  console.error('\n❌', e instanceof Error ? e.message : e);
  console.error('\nSuba a API: cd barbearia-api && npm run dev');
  process.exit(1);
});
