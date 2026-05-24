import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { nanoid } from 'nanoid';
import { z } from 'zod';

import { TIME_SLOTS } from './constants.js';
import { db } from './db.js';
import { env } from './env.js';
import { rateLimit } from './middleware/rate-limit.js';

type ServiceRow = {
  id: string;
  name: string;
  description: string;
  duration_minutes: number;
  price: number;
  icon: string;
};

type ProfessionalRow = {
  id: string;
  name: string;
  specialty: string;
  rating: number;
  avatar_initials: string;
};

type AppointmentRow = {
  id: string;
  client_id: string;
  service_id: string;
  professional_id: string;
  date: string;
  time: string;
  status: string;
  created_at: string;
  service_name?: string;
  professional_name?: string;
  duration_minutes?: number;
  price?: number;
};

function mapService(row: ServiceRow) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    durationMinutes: row.duration_minutes,
    price: row.price,
    icon: row.icon,
  };
}

function mapProfessional(row: ProfessionalRow) {
  return {
    id: row.id,
    name: row.name,
    specialty: row.specialty,
    rating: row.rating,
    avatarInitials: row.avatar_initials,
  };
}

function mapAppointment(row: AppointmentRow) {
  return {
    id: row.id,
    serviceId: row.service_id,
    serviceName: row.service_name!,
    professionalId: row.professional_id,
    professionalName: row.professional_name!,
    date: row.date,
    time: row.time,
    price: row.price!,
    durationMinutes: row.duration_minutes!,
    status: row.status as 'confirmado' | 'cancelado' | 'concluido',
    createdAt: row.created_at,
  };
}

function isPastSlot(dateKey: string, time: string): boolean {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (dateKey !== today) return false;
  const [hours, minutes] = time.split(':').map(Number);
  const slot = new Date();
  slot.setHours(hours, minutes, 0, 0);
  return slot <= now;
}

export const api = new Hono();

const appointmentsRateLimit = rateLimit({
  prefix: 'appointments',
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.appointmentsMax,
});

api.get('/shop', (c) => {
  const shop = db.prepare('SELECT name, tagline FROM shop WHERE id = 1').get() as
    | { name: string; tagline: string }
    | undefined;
  if (!shop) throw new HTTPException(404, { message: 'Barbearia não configurada' });
  return c.json(shop);
});

api.get('/services', (c) => {
  const rows = db.prepare('SELECT * FROM services ORDER BY name').all() as ServiceRow[];
  return c.json(rows.map(mapService));
});

api.get('/professionals', (c) => {
  const rows = db.prepare('SELECT * FROM professionals ORDER BY name').all() as ProfessionalRow[];
  return c.json(rows.map(mapProfessional));
});

api.get('/time-slots', (c) => c.json([...TIME_SLOTS]));

api.get('/availability', (c) => {
  const professionalId = c.req.query('professionalId');
  const date = c.req.query('date');
  if (!professionalId || !date) {
    throw new HTTPException(400, { message: 'professionalId e date são obrigatórios' });
  }

  const taken = db
    .prepare(
      `SELECT time FROM appointments
       WHERE professional_id = ? AND date = ? AND status = 'confirmado'`,
    )
    .all(professionalId, date) as { time: string }[];

  const takenSet = new Set(taken.map((t) => t.time));
  const available = TIME_SLOTS.filter(
    (slot) => !isPastSlot(date, slot) && !takenSet.has(slot),
  );

  return c.json({ date, professionalId, available });
});

api.get('/appointments', (c) => {
  const clientId = c.req.header('X-Client-Id');
  if (!clientId) {
    throw new HTTPException(400, { message: 'Header X-Client-Id é obrigatório' });
  }

  const rows = db
    .prepare(
      `SELECT a.*, s.name as service_name, s.duration_minutes, s.price,
              p.name as professional_name
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN professionals p ON p.id = a.professional_id
       WHERE a.client_id = ?
       ORDER BY a.created_at DESC`,
    )
    .all(clientId) as AppointmentRow[];

  return c.json(rows.map(mapAppointment));
});

const createSchema = z.object({
  serviceId: z.string().min(1),
  professionalId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
});

api.post('/appointments', appointmentsRateLimit, async (c) => {
  const clientId = c.req.header('X-Client-Id');
  if (!clientId) {
    throw new HTTPException(400, { message: 'Header X-Client-Id é obrigatório' });
  }

  const body = createSchema.parse(await c.req.json());

  if (!TIME_SLOTS.includes(body.time as (typeof TIME_SLOTS)[number])) {
    throw new HTTPException(400, { message: 'Horário inválido' });
  }
  if (isPastSlot(body.date, body.time)) {
    throw new HTTPException(400, { message: 'Horário no passado' });
  }

  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(body.serviceId) as
    | ServiceRow
    | undefined;
  const professional = db
    .prepare('SELECT * FROM professionals WHERE id = ?')
    .get(body.professionalId) as ProfessionalRow | undefined;

  if (!service || !professional) {
    throw new HTTPException(404, { message: 'Serviço ou profissional não encontrado' });
  }

  const conflict = db
    .prepare(
      `SELECT 1 FROM appointments
       WHERE professional_id = ? AND date = ? AND time = ? AND status = 'confirmado'`,
    )
    .get(body.professionalId, body.date, body.time);

  if (conflict) {
    throw new HTTPException(409, { message: 'Horário indisponível' });
  }

  const id = `apt-${nanoid(12)}`;
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO appointments (id, client_id, service_id, professional_id, date, time, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'confirmado', ?)`,
  ).run(id, clientId, body.serviceId, body.professionalId, body.date, body.time, createdAt);

  return c.json(
    mapAppointment({
      id,
      client_id: clientId,
      service_id: body.serviceId,
      professional_id: body.professionalId,
      date: body.date,
      time: body.time,
      status: 'confirmado',
      created_at: createdAt,
      service_name: service.name,
      professional_name: professional.name,
      duration_minutes: service.duration_minutes,
      price: service.price,
    }),
    201,
  );
});

api.patch('/appointments/:id/cancel', appointmentsRateLimit, (c) => {
  const clientId = c.req.header('X-Client-Id');
  if (!clientId) {
    throw new HTTPException(400, { message: 'Header X-Client-Id é obrigatório' });
  }

  const { id } = c.req.param();
  const result = db
    .prepare(
      `UPDATE appointments SET status = 'cancelado'
       WHERE id = ? AND client_id = ? AND status = 'confirmado'`,
    )
    .run(id, clientId);

  if (result.changes === 0) {
    throw new HTTPException(404, { message: 'Agendamento não encontrado' });
  }

  const row = db
    .prepare(
      `SELECT a.*, s.name as service_name, s.duration_minutes, s.price,
              p.name as professional_name
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN professionals p ON p.id = a.professional_id
       WHERE a.id = ?`,
    )
    .get(id) as AppointmentRow;

  return c.json(mapAppointment(row));
});
