/**
 * @file Parameterized SQLite repository and mappers for water, weight, and step logs.
 */
import {
  uuidv7,
  type StepLog,
  type StepSource,
  type WaterLog,
  type WeightLog,
} from '@nutritrack/shared';
import {
  enqueueOutboxMutation,
  getDatabase,
  recomputeDailyRollup,
  type SqliteExecutor,
} from '../../../db';

interface WaterRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  local_date: string;
  tz_offset_min: number;
  logged_at: string;
  amount_ml: number;
  label: string;
  version: number;
  device_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface WeightRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  local_date: string;
  tz_offset_min: number;
  logged_at: string;
  weight_kg: number;
  notes: string;
  version: number;
  device_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface StepRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  local_date: string;
  tz_offset_min: number;
  logged_at: string;
  steps: number;
  source: StepSource;
  notes: string;
  version: number;
  device_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

/**
 * Map a SQLite `water_logs` row into domain `WaterLog`.
 */
export function mapWaterRowToDomain(r: WaterRow): WaterLog {
  return {
    id: r.id,
    userId: r.user_id,
    localDate: r.local_date,
    tzOffsetMin: Number(r.tz_offset_min),
    loggedAt: r.logged_at,
    amountMl: Number(r.amount_ml),
    label: r.label,
    version: Number(r.version),
    deviceId: r.device_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

/**
 * Map a SQLite `weight_logs` row into domain `WeightLog`.
 */
export function mapWeightRowToDomain(r: WeightRow): WeightLog {
  return {
    id: r.id,
    userId: r.user_id,
    localDate: r.local_date,
    tzOffsetMin: Number(r.tz_offset_min),
    loggedAt: r.logged_at,
    weightKg: Number(r.weight_kg),
    notes: r.notes,
    version: Number(r.version),
    deviceId: r.device_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

/**
 * Map a SQLite `step_logs` row into domain `StepLog`.
 */
export function mapStepRowToDomain(r: StepRow): StepLog {
  return {
    id: r.id,
    userId: r.user_id,
    localDate: r.local_date,
    tzOffsetMin: Number(r.tz_offset_min),
    loggedAt: r.logged_at,
    steps: Number(r.steps),
    source: r.source,
    notes: r.notes,
    version: Number(r.version),
    deviceId: r.device_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

/**
 * Add a water intake entry, recompute `daily_rollups`, and enqueue outbox mutation.
 */
export async function logWater(
  db: SqliteExecutor | undefined,
  input: {
    id?: string;
    userId: string;
    localDate: string;
    tzOffsetMin: number;
    amountMl: number;
    label?: string;
    deviceId: string;
    loggedAt?: string;
  },
): Promise<WaterLog> {
  const exec = db ?? (await getDatabase());
  const id = input.id ?? uuidv7();
  const now = new Date().toISOString();
  const loggedAt = input.loggedAt ?? now;

  return exec.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO water_logs (
        id, user_id, local_date, tz_offset_min, logged_at, amount_ml, label,
        version, device_id, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, NULL)`,
      [
        id,
        input.userId,
        input.localDate,
        input.tzOffsetMin,
        loggedAt,
        input.amountMl,
        input.label ?? '',
        input.deviceId,
        now,
        now,
      ],
    );
    const [row] = await tx.query<WaterRow>('SELECT * FROM water_logs WHERE id = ?', [id]);
    const domain = mapWaterRowToDomain(row!);
    await enqueueOutboxMutation(
      tx,
      { entity: 'water_logs', entityId: id, op: 'upsert', payload: { ...domain } },
      now,
    );
    await recomputeDailyRollup(tx, input.userId, input.localDate, now);
    return domain;
  });
}

/**
 * Log body weight entry, recompute `daily_rollups`, and enqueue outbox mutation.
 */
export async function logWeight(
  db: SqliteExecutor | undefined,
  input: {
    id?: string;
    userId: string;
    localDate: string;
    tzOffsetMin: number;
    weightKg: number;
    notes?: string;
    deviceId: string;
    loggedAt?: string;
  },
): Promise<WeightLog> {
  const exec = db ?? (await getDatabase());
  const id = input.id ?? uuidv7();
  const now = new Date().toISOString();
  const loggedAt = input.loggedAt ?? now;

  return exec.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO weight_logs (
        id, user_id, local_date, tz_offset_min, logged_at, weight_kg, notes,
        version, device_id, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, NULL)`,
      [
        id,
        input.userId,
        input.localDate,
        input.tzOffsetMin,
        loggedAt,
        input.weightKg,
        input.notes ?? '',
        input.deviceId,
        now,
        now,
      ],
    );
    const [row] = await tx.query<WeightRow>('SELECT * FROM weight_logs WHERE id = ?', [id]);
    const domain = mapWeightRowToDomain(row!);
    await enqueueOutboxMutation(
      tx,
      { entity: 'weight_logs', entityId: id, op: 'upsert', payload: { ...domain } },
      now,
    );
    await recomputeDailyRollup(tx, input.userId, input.localDate, now);
    return domain;
  });
}

/**
 * Upsert steps for `(userId, localDate, source)`, either setting total or adding delta.
 */
export async function upsertSteps(
  db: SqliteExecutor | undefined,
  input: {
    id?: string;
    userId: string;
    localDate: string;
    tzOffsetMin: number;
    steps: number;
    mode: 'set' | 'add';
    source?: StepSource;
    notes?: string;
    deviceId: string;
    loggedAt?: string;
  },
): Promise<StepLog> {
  const exec = db ?? (await getDatabase());
  const now = new Date().toISOString();
  const source = input.source ?? 'manual';
  const loggedAt = input.loggedAt ?? now;

  return exec.transaction(async (tx) => {
    const [existing] = await tx.query<StepRow>(
      'SELECT * FROM step_logs WHERE user_id = ? AND local_date = ? AND source = ?',
      [input.userId, input.localDate, source],
    );

    const targetId = existing ? existing.id : (input.id ?? uuidv7());
    const nextSteps =
      existing && !existing.deleted_at && input.mode === 'add'
        ? existing.steps + input.steps
        : input.steps;

    await tx.run(
      `INSERT INTO step_logs (
        id, user_id, local_date, tz_offset_min, logged_at, steps, source, notes,
        version, device_id, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, NULL)
      ON CONFLICT (user_id, local_date, source) DO UPDATE SET
        steps = excluded.steps,
        logged_at = excluded.logged_at,
        notes = excluded.notes,
        version = step_logs.version + 1,
        device_id = excluded.device_id,
        updated_at = excluded.updated_at,
        deleted_at = NULL`,
      [
        targetId,
        input.userId,
        input.localDate,
        input.tzOffsetMin,
        loggedAt,
        nextSteps,
        source,
        input.notes ?? '',
        input.deviceId,
        now,
        now,
      ],
    );

    const [row] = await tx.query<StepRow>('SELECT * FROM step_logs WHERE id = ?', [targetId]);
    const domain = mapStepRowToDomain(row!);
    await enqueueOutboxMutation(
      tx,
      { entity: 'step_logs', entityId: targetId, op: 'upsert', payload: { ...domain } },
      now,
    );
    await recomputeDailyRollup(tx, input.userId, input.localDate, now);
    return domain;
  });
}

/**
 * Fetch recent weight logs ordered newest first.
 */
export async function listWeightLogs(
  db: SqliteExecutor | undefined,
  userId: string,
  limit = 60,
): Promise<WeightLog[]> {
  const exec = db ?? (await getDatabase());
  const rows = await exec.query<WeightRow>(
    `SELECT * FROM weight_logs
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY local_date DESC, logged_at DESC
     LIMIT ?`,
    [userId, limit],
  );
  return rows.map(mapWeightRowToDomain);
}

/**
 * Fetch water logs for a given localDate.
 */
export async function listWaterLogsByDate(
  db: SqliteExecutor | undefined,
  userId: string,
  localDate: string,
): Promise<WaterLog[]> {
  const exec = db ?? (await getDatabase());
  const rows = await exec.query<WaterRow>(
    `SELECT * FROM water_logs
     WHERE user_id = ? AND local_date = ? AND deleted_at IS NULL
     ORDER BY logged_at DESC`,
    [userId, localDate],
  );
  return rows.map(mapWaterRowToDomain);
}

/**
 * Fetch step logs ordered newest first.
 */
export async function listStepLogs(
  db: SqliteExecutor | undefined,
  userId: string,
  limit = 60,
): Promise<StepLog[]> {
  const exec = db ?? (await getDatabase());
  const rows = await exec.query<StepRow>(
    `SELECT * FROM step_logs
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY local_date DESC, logged_at DESC
     LIMIT ?`,
    [userId, limit],
  );
  return rows.map(mapStepRowToDomain);
}
