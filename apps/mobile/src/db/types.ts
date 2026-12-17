/**
 * @file Database abstraction interfaces for SQLite execution and outbox mutations.
 */
import type { SyncEntityType } from '@nutritrack/shared';

export type SqlValue = string | number | null;

/**
 * Minimal parameterized SQLite connection contract implemented by native/WASM and test drivers.
 */
export interface SqliteExecutor {
  executeBatch(sql: string): Promise<void>;
  run(sql: string, params?: ReadonlyArray<SqlValue>): Promise<{ changes: number }>;
  query<T extends Record<string, unknown>>(
    sql: string,
    params?: ReadonlyArray<SqlValue>,
  ): Promise<T[]>;
  transaction<T>(fn: (tx: SqliteExecutor) => Promise<T>): Promise<T>;
  persist?(): Promise<void>;
  close?(): Promise<void>;
}

export interface OutboxMutationInput {
  entity: SyncEntityType;
  entityId: string;
  op: 'upsert' | 'delete';
  payload: Record<string, unknown>;
}
