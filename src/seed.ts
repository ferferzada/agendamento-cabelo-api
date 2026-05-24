import { db, initDb } from './db.js';

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00',
];

initDb();

const shop = db.prepare('SELECT 1 FROM shop WHERE id = 1').get();
if (!shop) {
  db.prepare('INSERT INTO shop (id, name, tagline) VALUES (1, ?, ?)').run(
    'Barbearia Estilo',
    'Agende seu corte com praticidade',
  );
}

const serviceCount = db.prepare('SELECT COUNT(*) as c FROM services').get() as { c: number };
if (serviceCount.c === 0) {
  const insert = db.prepare(`
    INSERT INTO services (id, name, description, duration_minutes, price, icon)
    VALUES (@id, @name, @description, @duration_minutes, @price, @icon)
  `);
  const services = [
    { id: 'corte-masculino', name: 'Corte masculino', description: 'Corte clássico ou moderno com acabamento', duration_minutes: 40, price: 45, icon: 'cut-outline' },
    { id: 'corte-barba', name: 'Corte + barba', description: 'Corte completo com barba alinhada', duration_minutes: 60, price: 70, icon: 'man-outline' },
    { id: 'degrade', name: 'Degradê', description: 'Degradê nas laterais com topo definido', duration_minutes: 50, price: 55, icon: 'layers-outline' },
    { id: 'barba', name: 'Barba', description: 'Aparar e modelar a barba', duration_minutes: 25, price: 35, icon: 'brush-outline' },
    { id: 'sobrancelha', name: 'Sobrancelha', description: 'Design e limpeza da sobrancelha', duration_minutes: 15, price: 20, icon: 'eye-outline' },
  ];
  for (const s of services) insert.run(s);
}

const profCount = db.prepare('SELECT COUNT(*) as c FROM professionals').get() as { c: number };
if (profCount.c === 0) {
  const insert = db.prepare(`
    INSERT INTO professionals (id, name, specialty, rating, avatar_initials)
    VALUES (@id, @name, @specialty, @rating, @avatar_initials)
  `);
  const pros = [
    { id: 'joao', name: 'João Silva', specialty: 'Degradê e cortes modernos', rating: 4.9, avatar_initials: 'JS' },
    { id: 'marcos', name: 'Marcos Oliveira', specialty: 'Barba e clássicos', rating: 4.8, avatar_initials: 'MO' },
    { id: 'pedro', name: 'Pedro Costa', specialty: 'Cortes rápidos', rating: 4.7, avatar_initials: 'PC' },
  ];
  for (const p of pros) insert.run(p);
}

console.log('Seed OK. Horários fixos:', TIME_SLOTS.join(', '));
