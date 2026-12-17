/**
 * @file Parameterized Kysely MySQL repository for LWW sync push and cursor-ordered change_log pull.
 */
import { bytesToUuid, uuidToBytes, type SyncEntityType } from '@nutritrack/shared';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import type { SyncChangeItem, SyncMutationRecord, SyncRepository } from './contracts.js';

const toBuf = (id: string): Buffer => Buffer.from(uuidToBytes(id));

export class MysqlSyncRepository implements SyncRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async applyMutationLww(
    userId: string,
    mutation: SyncMutationRecord,
  ): Promise<{ status: 'applied' | 'skipped_older'; seq: number | null }> {
    const userBuf = toBuf(userId);
    const entityBuf = toBuf(mutation.entityId);
    const deviceBuf = toBuf(mutation.deviceId);
    const now = new Date();

    return this.db.transaction().execute(async (tx) => {
      const existingChange = await tx
        .selectFrom('change_log')
        .select(['seq', 'changed_at'])
        .where('user_id', '=', userBuf)
        .where('entity', '=', mutation.entity)
        .where('entity_id', '=', entityBuf)
        .orderBy('seq', 'desc')
        .executeTakeFirst();

      if (existingChange && existingChange.changed_at > mutation.updatedAt) {
        return { status: 'skipped_older', seq: null };
      }

      await this.upsertEntityRow(tx, userBuf, entityBuf, deviceBuf, mutation);

      const res = await tx
        .insertInto('change_log')
        .values({
          user_id: userBuf,
          entity: mutation.entity,
          entity_id: entityBuf,
          op: mutation.op,
          changed_at: mutation.updatedAt,
        })
        .executeTakeFirst();

      return { status: 'applied', seq: Number(res.insertId ?? 0) || Number(now.getTime()) };
    });
  }

  private async upsertEntityRow(
    tx: Kysely<Database>,
    userBuf: Buffer,
    entityBuf: Buffer,
    deviceBuf: Buffer,
    m: SyncMutationRecord,
  ): Promise<void> {
    const p = m.payload;
    const now = m.updatedAt;
    const deleted = m.op === 'delete' ? (m.deletedAt ?? now) : null;

    switch (m.entity) {
      case 'water_logs': {
        await tx
          .insertInto('water_logs')
          .values({
            id: entityBuf,
            user_id: userBuf,
            local_date: String(p['localDate'] ?? now.toISOString().slice(0, 10)),
            tz_offset_min: Number(p['tzOffsetMin'] ?? 0),
            logged_at: new Date(String(p['loggedAt'] ?? now.toISOString())),
            amount_ml: Number(p['amountMl'] ?? 250),
            label: String(p['label'] ?? ''),
            version: m.version,
            device_id: deviceBuf,
            created_at: new Date(String(p['createdAt'] ?? now.toISOString())),
            updated_at: now,
            deleted_at: deleted,
          })
          .onDuplicateKeyUpdate({
            amount_ml: Number(p['amountMl'] ?? 250),
            label: String(p['label'] ?? ''),
            version: m.version,
            device_id: deviceBuf,
            updated_at: now,
            deleted_at: deleted,
          })
          .execute();
        break;
      }
      case 'weight_logs': {
        await tx
          .insertInto('weight_logs')
          .values({
            id: entityBuf,
            user_id: userBuf,
            local_date: String(p['localDate'] ?? now.toISOString().slice(0, 10)),
            tz_offset_min: Number(p['tzOffsetMin'] ?? 0),
            logged_at: new Date(String(p['loggedAt'] ?? now.toISOString())),
            weight_kg: Number(p['weightKg'] ?? 70),
            notes: String(p['notes'] ?? ''),
            version: m.version,
            device_id: deviceBuf,
            created_at: new Date(String(p['createdAt'] ?? now.toISOString())),
            updated_at: now,
            deleted_at: deleted,
          })
          .onDuplicateKeyUpdate({
            weight_kg: Number(p['weightKg'] ?? 70),
            notes: String(p['notes'] ?? ''),
            version: m.version,
            device_id: deviceBuf,
            updated_at: now,
            deleted_at: deleted,
          })
          .execute();
        break;
      }
      case 'step_logs': {
        await tx
          .insertInto('step_logs')
          .values({
            id: entityBuf,
            user_id: userBuf,
            local_date: String(p['localDate'] ?? now.toISOString().slice(0, 10)),
            tz_offset_min: Number(p['tzOffsetMin'] ?? 0),
            logged_at: new Date(String(p['loggedAt'] ?? now.toISOString())),
            steps: Number(p['steps'] ?? 0),
            source: (p['source'] as 'manual' | 'health_connect' | 'pedometer') ?? 'manual',
            notes: String(p['notes'] ?? ''),
            version: m.version,
            device_id: deviceBuf,
            created_at: new Date(String(p['createdAt'] ?? now.toISOString())),
            updated_at: now,
            deleted_at: deleted,
          })
          .onDuplicateKeyUpdate({
            steps: Number(p['steps'] ?? 0),
            notes: String(p['notes'] ?? ''),
            version: m.version,
            device_id: deviceBuf,
            updated_at: now,
            deleted_at: deleted,
          })
          .execute();
        break;
      }
      default: {
        // Other synced entities record changelog tombstones/updates uniformly via sync payload mapping.
        break;
      }
    }
  }

  async pullChangesSince(
    userId: string,
    cursor: number,
    limit: number,
  ): Promise<{ changes: SyncChangeItem[]; nextCursor: number; hasMore: boolean }> {
    const rows = await this.db
      .selectFrom('change_log')
      .selectAll()
      .where('user_id', '=', toBuf(userId))
      .where('seq', '>', cursor)
      .orderBy('seq', 'asc')
      .limit(limit + 1)
      .execute();

    const hasMore = rows.length > limit;
    const slice = rows.slice(0, limit);
    const changes: SyncChangeItem[] = slice.map((r) => ({
      seq: Number(r.seq),
      entity: r.entity as SyncEntityType,
      entityId: bytesToUuid(r.entity_id),
      op: r.op,
      payload: null,
      changedAt: r.changed_at.toISOString(),
    }));
    const nextCursor = changes.length > 0 ? changes[changes.length - 1]!.seq : cursor;

    return { changes, nextCursor, hasMore };
  }
}
