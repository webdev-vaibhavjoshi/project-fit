/**
 * @file Capacitor SQLite + SQLCipher (native) and jeep-sqlite WASM (web) adapter.
 */
import { CapacitorSQLite } from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';
import { AppError, ErrorCode } from '@nutritrack/shared';
import { getOrCreateDbPassphrase } from '../lib/keystore';
import type { SqlValue, SqliteExecutor } from './types';

const DB_NAME = 'nutritrack_v2';

/**
 * SqliteExecutor backed by `@capacitor-community/sqlite` with SQLCipher on native Android/iOS.
 */
export class CapacitorSqliteExecutor implements SqliteExecutor {
  private readonly database = DB_NAME;
  private readonly isNative = Capacitor.isNativePlatform();
  private initialized = false;
  private inTx = false;

  /**
   * Open the encrypted database connection (and web store if running in PWA mode).
   */
  public async open(): Promise<void> {
    if (this.initialized) return;
    try {
      if (!this.isNative) {
        const { defineCustomElements } = await import('jeep-sqlite/loader');
        defineCustomElements(window);
        if (!document.querySelector('jeep-sqlite')) {
          const jeepEl = document.createElement('jeep-sqlite');
          jeepEl.setAttribute('wasmPath', '/assets');
          document.body.appendChild(jeepEl);
        }
        await customElements.whenDefined('jeep-sqlite');
        await CapacitorSQLite.initWebStore();
      } else {
        const stored = await CapacitorSQLite.isSecretStored();
        const passphrase = await getOrCreateDbPassphrase();
        if (!stored.result) {
          await CapacitorSQLite.setEncryptionSecret({ passphrase });
        }
      }

      let isOpen = false;
      try {
        const res = await CapacitorSQLite.isDBOpen({
          database: this.database,
          readonly: false,
        });
        isOpen = Boolean(res.result);
      } catch {
        // `isDBOpen` rejects on Web/native before `createConnection` has been called.
        isOpen = false;
      }

      if (!isOpen) {
        try {
          await CapacitorSQLite.createConnection({
            database: this.database,
            version: 1,
            encrypted: this.isNative,
            mode: this.isNative ? 'secret' : 'no-encryption',
            readonly: false,
          });
        } catch (connErr) {
          const msg = connErr instanceof Error ? connErr.message : String(connErr);
          if (!/already exists/i.test(msg)) {
            throw connErr;
          }
        }
        await CapacitorSQLite.open({ database: this.database });
      }
      this.initialized = true;
    } catch (cause) {
      throw new AppError({
        code: ErrorCode.STORAGE_ERROR,
        message: `Failed to open encrypted SQLite database: ${cause instanceof Error ? cause.message : String(cause)}`,
        cause,
      });
    }
  }

  public async executeBatch(sql: string): Promise<void> {
    await this.open();
    await CapacitorSQLite.execute({
      database: this.database,
      statements: sql,
      transaction: false,
    });
    if (!this.inTx) await this.persist();
  }

  public async run(
    sql: string,
    params: ReadonlyArray<SqlValue> = [],
  ): Promise<{ changes: number }> {
    await this.open();
    const res = await CapacitorSQLite.run({
      database: this.database,
      statement: sql,
      values: [...params],
      transaction: false,
    });
    if (!this.inTx) await this.persist();
    return { changes: Number(res.changes?.changes ?? 0) };
  }

  public async query<T extends Record<string, unknown>>(
    sql: string,
    params: ReadonlyArray<SqlValue> = [],
  ): Promise<T[]> {
    await this.open();
    const res = await CapacitorSQLite.query({
      database: this.database,
      statement: sql,
      values: [...params],
    });
    return (res.values ?? []) as T[];
  }

  public async transaction<T>(fn: (tx: SqliteExecutor) => Promise<T>): Promise<T> {
    await this.open();
    if (this.inTx) {
      return fn(this);
    }
    this.inTx = true;
    await CapacitorSQLite.beginTransaction({ database: this.database });
    try {
      const result = await fn(this);
      await CapacitorSQLite.commitTransaction({ database: this.database });
      await this.persist();
      return result;
    } catch (err) {
      await CapacitorSQLite.rollbackTransaction({ database: this.database });
      throw err;
    } finally {
      this.inTx = false;
    }
  }

  public async persist(): Promise<void> {
    if (!this.isNative && this.initialized) {
      await CapacitorSQLite.saveToStore({ database: this.database });
    }
  }

  public async close(): Promise<void> {
    if (!this.initialized) return;
    await CapacitorSQLite.closeConnection({ database: this.database });
    this.initialized = false;
  }
}
