/**
 * @file Atomic outbox mutation helper ensuring every domain write is queued for sync.
 */
import { uuidv7 } from '@nutritrack/shared';
import type { OutboxMutationInput, SqliteExecutor } from './types';

/**
 * Insert a durable sync outbox entry inside the same transaction as the domain write.
 */
export async function enqueueOutboxMutation(
  tx: SqliteExecutor,
  input: OutboxMutationInput,
  nowIso: string = new Date().toISOString(),
): Promise<string> {
  const id = uuidv7();
  const clientMutationId = uuidv7();
  await tx.run(
    `INSERT INTO outbox (
      id, entity, entity_id, op, payload, client_mutation_id, attempts, next_retry_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      input.entity,
      input.entityId,
      input.op,
      JSON.stringify(input.payload),
      clientMutationId,
      nowIso,
      nowIso,
    ],
  );
  return clientMutationId;
}
