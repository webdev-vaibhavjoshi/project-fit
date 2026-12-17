/**
 * @file CLI script seeding verified global foods into MySQL 8.4 idempotently.
 */
import { normalizeFoodKey, uuidToBytes, uuidv7 } from '@nutritrack/shared';
import { createMysqlClient } from './client.js';

const url =
  process.env['DATABASE_URL'] ??
  'mysql://nutritrack:nutritrack_dev_password@127.0.0.1:3306/nutritrack';

const SYSTEM_SEED_FOODS = [
  {
    id: '00000000-0000-7000-8000-000000000001',
    name: 'Wheat Chapati / Roti',
    unit: 'piece',
    grams: 35,
    kcal: 104,
    p: 3.1,
    c: 18.5,
    f: 1.8,
  },
  {
    id: '00000000-0000-7000-8000-000000000002',
    name: 'Cooked Basmati Rice',
    unit: 'bowl (150g)',
    grams: 150,
    kcal: 195,
    p: 4.0,
    c: 42.0,
    f: 0.4,
  },
  {
    id: '00000000-0000-7000-8000-000000000003',
    name: 'Yellow Dal Tadka',
    unit: 'bowl (200g)',
    grams: 200,
    kcal: 210,
    p: 11.2,
    c: 26.0,
    f: 6.5,
  },
  {
    id: '00000000-0000-7000-8000-000000000006',
    name: 'Boiled Whole Egg',
    unit: 'egg',
    grams: 50,
    kcal: 78,
    p: 6.3,
    c: 0.6,
    f: 5.3,
  },
];

const client = createMysqlClient(url);
try {
  const now = new Date();
  const deviceBytes = Buffer.from(uuidToBytes(uuidv7()));
  for (const item of SYSTEM_SEED_FOODS) {
    await client.db
      .insertInto('foods')
      .ignore()
      .values({
        id: Buffer.from(uuidToBytes(item.id)),
        owner_user_id: null,
        name: item.name,
        norm_key: normalizeFoodKey(item.name),
        unit: item.unit,
        grams_per_unit: item.grams,
        kcal: item.kcal,
        protein_g: item.p,
        carbs_g: item.c,
        fat_g: item.f,
        source: 'seed',
        confidence: 1,
        verified: 1,
        is_favorite: 0,
        use_count: 0,
        last_used_at: null,
        version: 1,
        device_id: deviceBytes,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      })
      .execute();
  }
  console.warn('MySQL seed completed.');
} finally {
  await client.destroy();
}
