/**
 * @file Reactive Zustand store exposing live device sync status for UI indicators and system states.
 */
import { create } from 'zustand';

export type SyncUiStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface SyncStatusState {
  status: SyncUiStatus;
  pendingCount: number;
  lastSyncAt: string | null;
  lastError: string | null;
  sessionExpired: boolean;
  setStatus: (patch: Partial<Omit<SyncStatusState, 'setStatus'>>) => void;
}

export const useSyncStore = create<SyncStatusState>((set) => ({
  status: 'idle',
  pendingCount: 0,
  lastSyncAt: null,
  lastError: null,
  sessionExpired: false,
  setStatus: (patch) => set((prev) => ({ ...prev, ...patch })),
}));
