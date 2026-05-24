# Barbearia API

Backend **leve** para o app de agendamentos: **Hono + SQLite** em um único processo (~30–50 MB RAM).

## Por que é barato na nuvem

| Item | Custo |
|------|--------|
| **SQLite** embutido | R$ 0 (sem servidor de banco) |
| **1 container** pequeno (256 MB) | ~US$ 4–7/mês (Fly.io, Railway, Render) |
| Tráfego baixo (barbearia) | quase sempre dentro do free tier |

Com ~R$ 100/mês você sobra margem para domínio + API + backup.

## Rodar local

```bash
cd barbearia-api
cp .env.example .env
npm install
npm run dev
```

O script `dev` carrega `.env` automaticamente (`PORT`, `API_KEY`, etc.).

API em `http://localhost:4000` (porta padrão em `.env`: `PORT=4000`)  
Teste: `http://localhost:4000/health`

### Segurança (API key + rate limit)

| Ambiente | `API_KEY` |
|----------|-----------|
| **Dev** | Opcional. Se definir no `.env`, o app deve enviar `X-API-Key`. |
| **Produção** | Obrigatória (≥ 24 caracteres). Servidor não sobe sem ela. |

Gere uma chave forte:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

No app (`barbearia-app`), use a mesma chave em `EXPO_PUBLIC_API_KEY`.

Limites padrão por IP (ajuste no `.env`): 120 req/min na API; 10 criações/cancelamentos de agendamento por minuto.

## Endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/health` | Status |
| GET | `/api/shop` | Nome e slogan |
| GET | `/api/services` | Serviços |
| GET | `/api/professionals` | Profissionais |
| GET | `/api/time-slots` | Horários fixos |
| GET | `/api/availability?professionalId=&date=` | Horários livres |
| GET | `/api/appointments` | Lista (header `X-Client-Id`) |
| POST | `/api/appointments` | Criar agendamento |
| PATCH | `/api/appointments/:id/cancel` | Cancelar |

Header `X-API-Key` (obrigatório em produção; em dev, se `API_KEY` estiver no `.env`).

## Deploy (Fly.io – exemplo)

```bash
fly auth login
fly launch   # escolha região gru (São Paulo)
fly volumes create barbearia_data --size 1
fly deploy
```

Defina secrets se quiser:

```bash
fly secrets set API_KEY=sua-chave-secreta-min-24-chars
```

O Fly define `NODE_ENV=production`; a API recusa iniciar sem `API_KEY` válida.

URL final: `https://barbearia-api.fly.dev` → use no app como `EXPO_PUBLIC_API_URL`.

## Alternativas baratas

- **Railway** – hobby ~US$5
- **Render** – free tier com spin-down (ok para testes)
- **VPS Hetzner** ~€4 + Docker (mais trabalho, mais controle)

## App mobile

No projeto `barbearia-app`, crie `.env`:

```
EXPO_PUBLIC_API_URL=http://192.168.1.4:4000
```

Use o IP da sua máquina na rede Wi‑Fi (não `localhost` no celular).
