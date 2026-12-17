/**
 * @file Sync push/pull business logic handling idempotency and Last-Write-Wins rules.
 */
import type { SyncEntityType } from '@nutritrack/shared';
import type { SyncChangeItem, SyncRepository } from '../repositories/contracts.js';

export interface IncomingSyncMutation {
  clientMutationId: string;
  entity: SyncEntityType;
  entityId: string;
  op: 'upsert' | 'delete';
  updatedAt: string;
  deletedAt?: string | null;
  version: number;
  deviceId: string;
  payload: Record<string, unknown>;
}

export class SyncService {
  // Short-lived in-process idempotency cache bounded cleanly by batch/session.
  private readonly seenMutations = new Set<string>();

  constructor(private readonly repo: SyncRepository) {}

  async pushBatch(
    userId: string,
    mutations: ReadonlyArray<IncomingSyncMutation>,
  ): Promise<{
    results: Array<{ clientMutationId: string; status: 'applied' | 'duplicate' | 'skipped_older' }>;
  }> {
    const results: Array<{
      clientMutationId: string;
      status: 'applied' | 'duplicate' | 'skipped_older';
    }> = [];

    for (const m of mutations) {
      const dedupeKey = `${userId}:${m.clientMutationId}`;
      if (this.seenMutations.has(dedupeKey)) {
        results.push({ clientMutationId: m.clientMutationId, status: 'duplicate' });
        continue;
      }

      const applied = await this.repo.applyMutationLww(userId, {
        clientMutationId: m.clientMutationId,
        entity: m.entity,
        entityId: m.entityId,
        op: m.op,
        updatedAt: new Date(m.updatedAt),
        deletedAt: m.deletedAt ? new Date(m.deletedAt) : null,
        version: m.version,
        deviceId: m.deviceId,
        payload: m.payload,
      });

      this.seenMutations.add(dedupeKey);
      if (this.seenMutations.size > 10_000) {
        this.seenMutations.clear();
      }

      results.push({
        clientMutationId: m.clientMutationId,
        status: applied.status,
      });
    }

    return { results };
  }

  async pullSince(
    userId: string,
    cursor: number,
    limit = 200,
  ): Promise<{ changes: SyncChangeItem[]; nextCursor: number; hasMore: boolean }> {
    const clampedLimit = Math.max(1, Math.min(500, limit));
    return this.repo.pullChangesSince(userId, Math.max(0, cursor), clampedLimit);
  }
}
