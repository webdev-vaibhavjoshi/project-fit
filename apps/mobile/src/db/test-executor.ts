/**
 * @file In-memory Node SQLite executor used solely in automated tests (not bundled in mobile runtime).
 */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SqlValue, SqliteExecutor } from './types';

/**
 * Real SQLite `:memory:` executor powered by Node 22 `node:sqlite` for Vitest suites.
 */
export class InMemoryNodeSqliteExecutor implements SqliteExecutor {
  private readonly conn: DatabaseSync;
  private txDepth = 0;

  constructor() {
    this.conn = new DatabaseSync(':memory:');
  }

  public async executeBatch(sql: string): Promise<void> {
    this.conn.exec(sql);
  }

  public async run(
    sql: string,
    params: ReadonlyArray<SqlValue> = [],
  ): Promise<{ changes: number }> {
    const stmt = this.conn.prepare(sql);
    const result = stmt.run(...(params as SQLInputValue[]));
    return { changes: Number(result.changes ?? 0) };
  }

  public async query<T extends Record<string, unknown>>(
    sql: string,
    params: ReadonlyArray<SqlValue> = [],
  ): Promise<T[]> {
    const stmt = this.conn.prepare(sql);
    return stmt.all(...(params as SQLInputValue[])) as T[];
  }

  public async transaction<T>(fn: (tx: SqliteExecutor) => Promise<T>): Promise<T> {
    const isOuter = this.txDepth === 0;
    this.txDepth += 1;
    if (isOuter) this.conn.exec('BEGIN IMMEDIATE');
    try {
      const res = await fn(this);
      if (isOuter) this.conn.exec('COMMIT');
      return res;
    } catch (err) {
      if (isOuter) this.conn.exec('ROLLBACK');
      throw err;
    } finally {
      this.txDepth -= 1;
    }
  }

  public async close(): Promise<void> {
    this.conn.close();
  }
}
