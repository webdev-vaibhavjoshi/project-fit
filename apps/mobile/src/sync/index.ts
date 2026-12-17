/**
 * @file Public barrel export for device offline-first sync engine and reactive status store.
 */
export { attachLocalDataToUser, computeBackoffDelayMs, SyncEngine } from './engine';
export { useSyncStore, type SyncStatusState, type SyncUiStatus } from './sync-store';
