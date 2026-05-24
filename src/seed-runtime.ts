import { db } from './db.js';

/** Popula dados iniciais na primeira execução (sem script separado). */
export function seedIfEmpty() {
  const shop = db.prepare('SELECT 1 FROM shop WHERE id = 1').get();
  if (shop) return;

  db.prepare('INSERT INTO shop (id, name, tagline) VALUES (1, ?, ?)').run(
    'Barbearia Estilo',
    'Agende seu corte com praticidade',
  );

  const insertService = db.prepare(`
    INSERT INTO services (id, name, description, duration_minutes, price, icon)
    VALUES (@id, @name, @description, @duration_minutes, @price, @icon)
  `);
  for (const s of [
    { id: 'corte-masculino', name: 'Corte masculino', description: 'Corte clássico ou moderno com acabamento', duration_minutes: 40, price: 45, icon: 'cut-outline' },
    { id: 'corte-barba', name: 'Corte + barba', description: 'Corte completo com barba alinhada', duration_minutes: 60, price: 70, icon: 'man-outline' },
    { id: 'degrade', name: 'Degradê', description: 'Degradê nas laterais com topo definido', duration_minutes: 50, price: 55, icon: 'layers-outline' },
    { id: 'barba', name: 'Barba', description: 'Aparar e modelar a barba', duration_minutes: 25, price: 35, icon: 'brush-outline' },
    { id: 'sobrancelha', name: 'Sobrancelha', description: 'Design e limpeza da sobrancelha', duration_minutes: 15, price: 20, icon: 'eye-outline' },
  ]) {
    insertService.run(s);
  }

  const insertProf = db.prepare(`
    INSERT INTO professionals (id, name, specialty, rating, avatar_initials)
    VALUES (@id, @name, @specialty, @rating, @avatar_initials)
  `);
  for (const p of [
    { id: 'joao', name: 'João Silva', specialty: 'Degradê e cortes modernos', rating: 4.9, avatar_initials: 'JS' },
    { id: 'marcos', name: 'Marcos Oliveira', specialty: 'Barba e clássicos', rating: 4.8, avatar_initials: 'MO' },
    { id: 'pedro', name: 'Pedro Costa', specialty: 'Cortes rápidos', rating: 4.7, avatar_initials: 'PC' },
  ]) {
    insertProf.run(p);
  }

  console.log('Dados iniciais criados no SQLite');
}
