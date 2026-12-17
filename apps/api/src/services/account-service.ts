/**
 * @file Account data export, DPDP/GDPR complete account purge, and user feedback service.
 */
import { uuidv7 } from '@nutritrack/shared';
import type { AccountRepository } from '../repositories/contracts.js';

export class AccountService {
  constructor(private readonly repo: AccountRepository) {}

  async exportData(userId: string): Promise<Record<string, unknown>> {
    return this.repo.exportUserData(userId);
  }

  async deleteAccount(userId: string): Promise<void> {
    await this.repo.purgeUserAccount(userId);
  }

  async submitFeedback(input: {
    userId: string;
    category: 'bug' | 'feature' | 'nutrition' | 'other';
    message: string;
    appVersion: string;
  }): Promise<{ id: string }> {
    const id = uuidv7();
    await this.repo.saveFeedback({
      id,
      userId: input.userId,
      category: input.category,
      message: input.message,
      appVersion: input.appVersion,
    });
    return { id };
  }
}
