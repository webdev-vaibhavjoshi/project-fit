/**
 * @file Parameterized Kysely MySQL repository for user data export, full deletion, and feedback.
 */
import { bytesToUuid, uuidToBytes } from '@nutritrack/shared';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import type { AccountRepository } from './contracts.js';

const toBuf = (id: string): Buffer => Buffer.from(uuidToBytes(id));

export class MysqlAccountRepository implements AccountRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async exportUserData(userId: string): Promise<Record<string, unknown>> {
    const uBuf = toBuf(userId);
    const [profile, settings, goals, meals, waterLogs, weightLogs, stepLogs] = await Promise.all([
      this.db
        .selectFrom('user_profiles')
        .selectAll()
        .where('user_id', '=', uBuf)
        .executeTakeFirst(),
      this.db
        .selectFrom('user_settings')
        .selectAll()
        .where('user_id', '=', uBuf)
        .executeTakeFirst(),
      this.db.selectFrom('user_goals').selectAll().where('user_id', '=', uBuf).execute(),
      this.db.selectFrom('meals').selectAll().where('user_id', '=', uBuf).execute(),
      this.db.selectFrom('water_logs').selectAll().where('user_id', '=', uBuf).execute(),
      this.db.selectFrom('weight_logs').selectAll().where('user_id', '=', uBuf).execute(),
      this.db.selectFrom('step_logs').selectAll().where('user_id', '=', uBuf).execute(),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      userId,
      profile: profile
        ? { ...profile, user_id: userId, device_id: bytesToUuid(profile.device_id) }
        : null,
      settings: settings
        ? { ...settings, user_id: userId, device_id: bytesToUuid(settings.device_id) }
        : null,
      goalsCount: goals.length,
      mealsCount: meals.length,
      waterLogsCount: waterLogs.length,
      weightLogsCount: weightLogs.length,
      stepLogsCount: stepLogs.length,
    };
  }

  async purgeUserAccount(userId: string): Promise<void> {
    const uBuf = toBuf(userId);
    await this.db.transaction().execute(async (tx) => {
      // ON DELETE CASCADE purges child domain rows cleanly; also clear audit_log & change_log.
      await tx.deleteFrom('change_log').where('user_id', '=', uBuf).execute();
      await tx.deleteFrom('audit_log').where('user_id', '=', uBuf).execute();
      await tx.deleteFrom('users').where('id', '=', uBuf).execute();
    });
  }

  async saveFeedback(input: {
    id: string;
    userId: string;
    category: 'bug' | 'feature' | 'nutrition' | 'other';
    message: string;
    appVersion: string;
  }): Promise<void> {
    await this.db
      .insertInto('feedback')
      .values({
        id: toBuf(input.id),
        user_id: toBuf(input.userId),
        category: input.category,
        message: input.message,
        app_version: input.appVersion,
        created_at: new Date(),
      })
      .execute();
  }
}
